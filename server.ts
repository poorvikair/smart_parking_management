import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import QRCode from 'qrcode';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import { and, desc, eq, ilike, or, sql } from 'drizzle-orm';
import { createServer as createViteServer } from 'vite';
import { db } from './src/db/index.ts';
import { ensureSeeded } from './src/db/seed.ts';
import {
  bookings,
  notifications,
  parkingLocations,
  parkingOperators,
  parkingSlots,
  payments,
  qrPasses,
  roles,
  sensorData,
  users,
  vehicles,
} from './src/db/schema.ts';
import {
  requireAuth,
  requireRole,
  signSessionToken,
  type AuthRequest,
} from './src/middleware/auth.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json());

// Helper: recalculate available slots for a location inside a transaction or db
async function syncLocationAvailability(executor: typeof db, locationId: number): Promise<number> {
  const slots = await executor
    .select({ status: parkingSlots.status })
    .from(parkingSlots)
    .where(eq(parkingSlots.locationId, locationId));

  const availableCount = slots.filter((s) => s.status === 'AVAILABLE').length;
  await executor
    .update(parkingLocations)
    .set({ availableSlots: availableCount, totalSlots: slots.length })
    .where(eq(parkingLocations.id, locationId));
  return availableCount;
}

// Lazy seed middleware for API routes
app.use('/api', async (_req, res, next) => {
  try {
    await ensureSeeded();
    next();
  } catch (err) {
    console.error('Database initialization/seeding failed:', err);
    res.status(503).json({ error: 'Database is initializing. Please retry in a moment.' });
  }
});

// ==================== AUTH ROUTES ====================

app.post('/api/auth/register', async (req, res) => {
  try {
    const { fullName, email, mobile, password, preferredLanguage } = req.body as {
      fullName?: string;
      email?: string;
      mobile?: string;
      password?: string;
      preferredLanguage?: string;
    };

    if (!fullName || !email || !mobile || !password || password.length < 6) {
      res.status(400).json({ error: 'All fields are required and password must be at least 6 characters.' });
      return;
    }

    const normalizedEmail = email.trim().toLowerCase();
    const normalizedMobile = mobile.trim();

    const existing = await db
      .select()
      .from(users)
      .where(or(eq(users.email, normalizedEmail), eq(users.mobile, normalizedMobile)))
      .limit(1);

    if (existing.length > 0) {
      res.status(409).json({ error: 'An account with this email or mobile number already exists.' });
      return;
    }

    const [customerRole] = await db.select().from(roles).where(eq(roles.name, 'CUSTOMER')).limit(1);
    const passwordHash = await bcrypt.hash(password, 10);
    const uid = `local_${crypto.randomUUID()}`;

    const [created] = await db
      .insert(users)
      .values({
        uid,
        fullName: fullName.trim(),
        email: normalizedEmail,
        mobile: normalizedMobile,
        passwordHash,
        preferredLanguage: preferredLanguage === 'en' ? 'en' : 'kn',
        roleId: customerRole.id,
        roleName: 'CUSTOMER',
      })
      .returning();

    const token = signSessionToken(created.id, created.roleName);
    res.status(201).json({
      token,
      user: {
        id: created.id,
        uid: created.uid,
        fullName: created.fullName,
        email: created.email,
        mobile: created.mobile,
        preferredLanguage: created.preferredLanguage,
        roleName: created.roleName,
      },
    });
  } catch (err) {
    console.error('Registration error:', err);
    res.status(500).json({ error: 'Failed to register user.' });
  }
});

app.post('/api/auth/login', async (req, res) => {
  try {
    const { identifier, password } = req.body as { identifier?: string; password?: string };
    if (!identifier || !password) {
      res.status(400).json({ error: 'Email/mobile and password are required.' });
      return;
    }

    const cleanId = identifier.trim();
    const found = await db
      .select()
      .from(users)
      .where(or(eq(users.email, cleanId.toLowerCase()), eq(users.mobile, cleanId)))
      .limit(1);

    if (found.length === 0 || !found[0].passwordHash) {
      res.status(401).json({ error: 'Invalid credentials.' });
      return;
    }

    const valid = await bcrypt.compare(password, found[0].passwordHash);
    if (!valid) {
      res.status(401).json({ error: 'Invalid credentials.' });
      return;
    }

    const u = found[0];
    const token = signSessionToken(u.id, u.roleName);
    res.json({
      token,
      user: {
        id: u.id,
        uid: u.uid,
        fullName: u.fullName,
        email: u.email,
        mobile: u.mobile,
        preferredLanguage: u.preferredLanguage,
        roleName: u.roleName,
      },
    });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Authentication failed.' });
  }
});

app.post('/api/auth/forgot-password', async (req, res) => {
  try {
    const { identifier, newPassword } = req.body as { identifier?: string; newPassword?: string };
    if (!identifier) {
      res.status(400).json({ error: 'Email or mobile number is required.' });
      return;
    }
    const cleanId = identifier.trim();
    const found = await db
      .select()
      .from(users)
      .where(or(eq(users.email, cleanId.toLowerCase()), eq(users.mobile, cleanId)))
      .limit(1);

    if (found.length === 0) {
      res.status(404).json({ error: 'No account found with that email or mobile number.' });
      return;
    }

    if (newPassword && newPassword.length >= 6) {
      const passwordHash = await bcrypt.hash(newPassword, 10);
      await db.update(users).set({ passwordHash }).where(eq(users.id, found[0].id));
      res.json({ message: 'Password updated successfully. You can now log in.' });
      return;
    }

    res.json({
      verified: true,
      message: 'Account verified. Enter your new password to complete reset.',
    });
  } catch (err) {
    console.error('Forgot password error:', err);
    res.status(500).json({ error: 'Password reset failed.' });
  }
});

app.get('/api/auth/me', requireAuth, async (req: AuthRequest, res) => {
  res.json({ user: req.authUser });
});

app.patch('/api/auth/language', requireAuth, async (req: AuthRequest, res) => {
  try {
    const lang = req.body?.language === 'en' ? 'en' : 'kn';
    await db
      .update(users)
      .set({ preferredLanguage: lang })
      .where(eq(users.id, req.authUser!.id));
    res.json({ preferredLanguage: lang });
  } catch (err) {
    console.error('Language update error:', err);
    res.status(500).json({ error: 'Failed to update language preference.' });
  }
});

// ==================== LOCATIONS & SLOTS ====================

app.get('/api/locations', async (req, res) => {
  try {
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
    const vehicleType = typeof req.query.vehicleType === 'string' ? req.query.vehicleType : 'ALL';

    const whereClause = search
      ? and(
          eq(parkingLocations.isActive, true),
          or(
            ilike(parkingLocations.locality, `%${search}%`),
            ilike(parkingLocations.nameEn, `%${search}%`),
            ilike(parkingLocations.nameKn, `%${search}%`),
            ilike(parkingLocations.landmark, `%${search}%`),
            ilike(parkingLocations.addressEn, `%${search}%`)
          )
        )
      : eq(parkingLocations.isActive, true);

    const locs = await db
      .select()
      .from(parkingLocations)
      .where(whereClause)
      .orderBy(parkingLocations.distanceKm);

    const allSlots = await db.select().from(parkingSlots);
    const slotStatsByLoc: Record<
      number,
      {
        available: number;
        occupied: number;
        reserved: number;
        outOfService: number;
        twoWheelerAvailable: number;
        fourWheelerAvailable: number;
      }
    > = {};

    for (const s of allSlots) {
      if (!slotStatsByLoc[s.locationId]) {
        slotStatsByLoc[s.locationId] = {
          available: 0,
          occupied: 0,
          reserved: 0,
          outOfService: 0,
          twoWheelerAvailable: 0,
          fourWheelerAvailable: 0,
        };
      }
      const stat = slotStatsByLoc[s.locationId];
      if (s.status === 'AVAILABLE') {
        stat.available++;
        if (s.vehicleType === 'TWO_WHEELER') stat.twoWheelerAvailable++;
        if (s.vehicleType === 'FOUR_WHEELER') stat.fourWheelerAvailable++;
      } else if (s.status === 'OCCUPIED') stat.occupied++;
      else if (s.status === 'RESERVED') stat.reserved++;
      else stat.outOfService++;
    }

    const enriched = locs
      .map((loc) => ({
        ...loc,
        stats: slotStatsByLoc[loc.id] ?? {
          available: loc.availableSlots,
          occupied: 0,
          reserved: 0,
          outOfService: 0,
          twoWheelerAvailable: 0,
          fourWheelerAvailable: 0,
        },
      }))
      .filter((loc) => {
        if (vehicleType === 'TWO_WHEELER') return loc.stats.twoWheelerAvailable > 0;
        if (vehicleType === 'FOUR_WHEELER') return loc.stats.fourWheelerAvailable > 0;
        return true;
      });

    res.json({ locations: enriched });
  } catch (err) {
    console.error('Locations query failed:', err);
    res.status(500).json({ error: 'Failed to load parking locations.' });
  }
});

app.get('/api/locations/:id/slots', async (req, res) => {
  try {
    const locationId = Number(req.params.id);
    if (!Number.isFinite(locationId)) {
      res.status(400).json({ error: 'Invalid location ID' });
      return;
    }

    const [location] = await db
      .select()
      .from(parkingLocations)
      .where(eq(parkingLocations.id, locationId))
      .limit(1);

    if (!location) {
      res.status(404).json({ error: 'Location not found' });
      return;
    }

    const slots = await db
      .select()
      .from(parkingSlots)
      .where(eq(parkingSlots.locationId, locationId))
      .orderBy(parkingSlots.slotCode);

    const recentSensors = await db
      .select()
      .from(sensorData)
      .where(eq(sensorData.locationId, locationId))
      .orderBy(desc(sensorData.recordedAt))
      .limit(10);

    res.json({ location, slots, recentSensors });
  } catch (err) {
    console.error('Slots fetch error:', err);
    res.status(500).json({ error: 'Failed to load parking slots.' });
  }
});

// ==================== BOOKINGS, PAYMENTS & QR PASS ====================

app.post('/api/bookings', requireAuth, async (req: AuthRequest, res) => {
  try {
    const {
      locationId,
      slotId,
      vehicleNumber,
      vehicleType,
      bookingDate,
      entryTime,
      exitTime,
      durationHours,
      paymentMethod,
      paymentDetail,
    } = req.body as {
      locationId?: number;
      slotId?: number;
      vehicleNumber?: string;
      vehicleType?: 'TWO_WHEELER' | 'FOUR_WHEELER';
      bookingDate?: string;
      entryTime?: string;
      exitTime?: string;
      durationHours?: number;
      paymentMethod?: 'UPI' | 'CARD' | 'CASH';
      paymentDetail?: string;
    };

    if (
      !locationId ||
      !vehicleNumber ||
      !vehicleType ||
      !bookingDate ||
      !entryTime ||
      !exitTime ||
      !durationHours ||
      durationHours < 1
    ) {
      res.status(400).json({ error: 'Missing required booking details.' });
      return;
    }

    const cleanReg = vehicleNumber.trim().toUpperCase();
    if (!/^[A-Z]{2}[-\s]?[0-9]{1,2}[-\s]?[A-Z]{1,3}[-\s]?[0-9]{3,4}$/.test(cleanReg)) {
      res.status(400).json({ error: 'Invalid Indian vehicle registration format (e.g. KA-01-MJ-4821).' });
      return;
    }

    const method = paymentMethod === 'CARD' || paymentMethod === 'CASH' ? paymentMethod : 'UPI';

    // Never store raw card numbers — mask immediately
    let maskedDetail = 'Pay at Entry Gate (Cash)';
    if (method === 'UPI') {
      const upi = (paymentDetail || 'commuter@okicici').trim();
      const [handle, bank] = upi.split('@');
      maskedDetail = `${(handle || 'user').slice(0, 3)}***@${bank || 'upi'}`;
    } else if (method === 'CARD') {
      const digits = (paymentDetail || '4821').replace(/\D/g, '');
      const last4 = digits.slice(-4).padStart(4, '0');
      maskedDetail = `CARD **** ${last4}`;
    }

    const result = await db.transaction(async (tx) => {
      const [loc] = await tx
        .select()
        .from(parkingLocations)
        .where(eq(parkingLocations.id, locationId))
        .limit(1);

      if (!loc) {
        throw new Error('LOCATION_NOT_FOUND');
      }

      // Concurrency control: lock selected or first available matching slot using FOR UPDATE
      let lockedSlotRows;
      if (slotId) {
        lockedSlotRows = await tx.execute(
          sql`SELECT id, slot_code, vehicle_type, status FROM parking_slots WHERE id = ${slotId} AND location_id = ${locationId} FOR UPDATE`
        );
      } else {
        lockedSlotRows = await tx.execute(
          sql`SELECT id, slot_code, vehicle_type, status FROM parking_slots WHERE location_id = ${locationId} AND vehicle_type = ${vehicleType} AND status = 'AVAILABLE' ORDER BY id ASC LIMIT 1 FOR UPDATE`
        );
      }

      const slotRow = lockedSlotRows.rows[0] as
        | { id: number; slot_code: string; vehicle_type: string; status: string }
        | undefined;

      if (!slotRow || slotRow.status !== 'AVAILABLE') {
        throw new Error('SLOT_UNAVAILABLE');
      }

      const rate = vehicleType === 'TWO_WHEELER' ? loc.twoWheelerRate : loc.fourWheelerRate;
      const totalAmount = rate * Math.min(24, Math.max(1, Math.round(durationHours)));
      const bookingCode = `BLR-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
      const qrToken = `NP-QR-${bookingCode}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
      const transactionId = `${method}-BLR-${Math.floor(1000000 + Math.random() * 9000000)}`;
      const paymentStatus = method === 'CASH' ? 'PENDING' : 'PAID';

      await tx
        .update(parkingSlots)
        .set({ status: 'RESERVED', updatedAt: new Date() })
        .where(eq(parkingSlots.id, slotRow.id));

      const [createdBooking] = await tx
        .insert(bookings)
        .values({
          bookingCode,
          userId: req.authUser!.id,
          locationId: loc.id,
          slotId: slotRow.id,
          vehicleNumber: cleanReg,
          vehicleType,
          bookingDate,
          entryTime,
          exitTime,
          durationHours,
          totalAmount,
          status: 'CONFIRMED',
          paymentStatus,
        })
        .returning();

      const [createdPayment] = await tx
        .insert(payments)
        .values({
          bookingId: createdBooking.id,
          userId: req.authUser!.id,
          transactionId,
          amount: totalAmount,
          method,
          status: method === 'CASH' ? 'PENDING' : 'SUCCESS',
          maskedDetail,
        })
        .returning();

      const [createdQr] = await tx
        .insert(qrPasses)
        .values({
          bookingId: createdBooking.id,
          qrToken,
          customerName: req.authUser!.fullName,
          vehicleNumber: cleanReg,
          locationName: loc.nameEn,
          slotCode: slotRow.slot_code,
          entryTime: `${bookingDate} ${entryTime}`,
          exitTime: `${bookingDate} ${exitTime}`,
          paymentStatus,
          isVerified: false,
        })
        .returning();

      await tx.insert(notifications).values({
        userId: req.authUser!.id,
        titleKn: 'ಪಾರ್ಕಿಂಗ್ ಸ್ಲಾಟ್ ಕಾಯ್ದಿರಿಸಲಾಗಿದೆ',
        titleEn: 'Parking Slot Reserved',
        messageKn: `${loc.nameKn} (${slotRow.slot_code}) - ಬುಕ್ಕಿಂಗ್ ID: ${bookingCode}`,
        messageEn: `${loc.nameEn} (${slotRow.slot_code}) - Booking ID: ${bookingCode}`,
        isRead: false,
      });

      const remainingSlots = await tx
        .select({ status: parkingSlots.status })
        .from(parkingSlots)
        .where(eq(parkingSlots.locationId, loc.id));
      const availableCount = remainingSlots.filter((s) => s.status === 'AVAILABLE').length;
      await tx
        .update(parkingLocations)
        .set({ availableSlots: availableCount })
        .where(eq(parkingLocations.id, loc.id));

      return {
        booking: createdBooking,
        payment: createdPayment,
        qrPass: createdQr,
        location: loc,
        slotCode: slotRow.slot_code,
      };
    });

    const qrDataUrl = await QRCode.toDataURL(
      JSON.stringify({
        token: result.qrPass.qrToken,
        bookingCode: result.booking.bookingCode,
        vehicle: result.booking.vehicleNumber,
        slot: result.slotCode,
      }),
      { width: 240, margin: 1 }
    );

    res.status(201).json({
      ...result,
      qrDataUrl,
    });
  } catch (err) {
    if (err instanceof Error && err.message === 'SLOT_UNAVAILABLE') {
      res.status(409).json({ error: 'Selected slot is no longer available. Please pick another slot.' });
      return;
    }
    if (err instanceof Error && err.message === 'LOCATION_NOT_FOUND') {
      res.status(404).json({ error: 'Parking location not found.' });
      return;
    }
    console.error('Booking creation error:', err);
    res.status(500).json({ error: 'Failed to create booking.' });
  }
});

app.get('/api/bookings/my', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userBookings = await db
      .select()
      .from(bookings)
      .where(eq(bookings.userId, req.authUser!.id))
      .orderBy(desc(bookings.createdAt));

    const allLocs = await db.select().from(parkingLocations);
    const locMap = Object.fromEntries(allLocs.map((l) => [l.id, l]));

    const allSlots = await db.select().from(parkingSlots);
    const slotMap = Object.fromEntries(allSlots.map((s) => [s.id, s]));

    const userPayments = await db
      .select()
      .from(payments)
      .where(eq(payments.userId, req.authUser!.id));
    const paymentByBooking = Object.fromEntries(userPayments.map((p) => [p.bookingId, p]));

    const allQr = await db.select().from(qrPasses);
    const qrByBooking = Object.fromEntries(allQr.map((q) => [q.bookingId, q]));

    const enriched = await Promise.all(
      userBookings.map(async (b) => {
        const qr = qrByBooking[b.id];
        const qrDataUrl = qr
          ? await QRCode.toDataURL(
              JSON.stringify({
                token: qr.qrToken,
                bookingCode: b.bookingCode,
                vehicle: b.vehicleNumber,
                slot: qr.slotCode,
              }),
              { width: 220, margin: 1 }
            )
          : null;
        return {
          ...b,
          location: locMap[b.locationId] ?? null,
          slot: slotMap[b.slotId] ?? null,
          payment: paymentByBooking[b.id] ?? null,
          qrPass: qr ?? null,
          qrDataUrl,
        };
      })
    );

    res.json({ bookings: enriched });
  } catch (err) {
    console.error('Fetch my bookings failed:', err);
    res.status(500).json({ error: 'Failed to load your bookings.' });
  }
});

app.post('/api/bookings/:id/cancel', requireAuth, async (req: AuthRequest, res) => {
  try {
    const bookingId = Number(req.params.id);
    if (!Number.isFinite(bookingId)) {
      res.status(400).json({ error: 'Invalid booking ID' });
      return;
    }

    await db.transaction(async (tx) => {
      const [existing] = await tx
        .select()
        .from(bookings)
        .where(and(eq(bookings.id, bookingId), eq(bookings.userId, req.authUser!.id)))
        .limit(1);

      if (!existing) {
        throw new Error('NOT_FOUND');
      }
      if (existing.status === 'CANCELLED' || existing.status === 'COMPLETED') {
        throw new Error('CANNOT_CANCEL');
      }

      await tx
        .update(bookings)
        .set({ status: 'CANCELLED', paymentStatus: 'REFUNDED' })
        .where(eq(bookings.id, bookingId));

      await tx
        .update(payments)
        .set({ status: 'REFUNDED' })
        .where(eq(payments.bookingId, bookingId));

      await tx
        .update(parkingSlots)
        .set({ status: 'AVAILABLE', updatedAt: new Date() })
        .where(eq(parkingSlots.id, existing.slotId));

      const locSlots = await tx
        .select({ status: parkingSlots.status })
        .from(parkingSlots)
        .where(eq(parkingSlots.locationId, existing.locationId));
      const availableCount = locSlots.filter((s) => s.status === 'AVAILABLE').length;
      await tx
        .update(parkingLocations)
        .set({ availableSlots: availableCount })
        .where(eq(parkingLocations.id, existing.locationId));

      await tx.insert(notifications).values({
        userId: req.authUser!.id,
        titleKn: 'ಬುಕ್ಕಿಂಗ್ ರದ್ದುಗೊಳಿಸಲಾಗಿದೆ',
        titleEn: 'Booking Cancelled',
        messageKn: `ಬುಕ್ಕಿಂಗ್ ${existing.bookingCode} ರದ್ದುಗೊಳಿಸಲಾಗಿದೆ. ಮರುಪಾವತಿ ಪ್ರಕ್ರಿಯೆ ಆರಂಭವಾಗಿದೆ.`,
        messageEn: `Booking ${existing.bookingCode} cancelled. Refund initiated.`,
        isRead: false,
      });
    });

    res.json({ success: true });
  } catch (err) {
    if (err instanceof Error && err.message === 'NOT_FOUND') {
      res.status(404).json({ error: 'Booking not found.' });
      return;
    }
    if (err instanceof Error && err.message === 'CANNOT_CANCEL') {
      res.status(400).json({ error: 'Completed or already cancelled bookings cannot be cancelled.' });
      return;
    }
    console.error('Cancel booking error:', err);
    res.status(500).json({ error: 'Failed to cancel booking.' });
  }
});

// ==================== CUSTOMER SUMMARY & VEHICLES ====================

app.get('/api/customer/summary', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userBookings = await db
      .select()
      .from(bookings)
      .where(eq(bookings.userId, req.authUser!.id));
    const userVehicles = await db
      .select()
      .from(vehicles)
      .where(eq(vehicles.userId, req.authUser!.id));
    const userNotifs = await db
      .select()
      .from(notifications)
      .where(eq(notifications.userId, req.authUser!.id))
      .orderBy(desc(notifications.createdAt))
      .limit(10);

    const totalSpent = userBookings
      .filter((b) => b.status !== 'CANCELLED')
      .reduce((acc, b) => acc + b.totalAmount, 0);

    const activeCount = userBookings.filter(
      (b) => b.status === 'CONFIRMED' || b.status === 'CHECKED_IN'
    ).length;

    res.json({
      stats: {
        totalBookings: userBookings.length,
        activeBookings: activeCount,
        totalSpent,
        savedVehicles: userVehicles.length,
      },
      vehicles: userVehicles,
      notifications: userNotifs,
    });
  } catch (err) {
    console.error('Customer summary error:', err);
    res.status(500).json({ error: 'Failed to fetch dashboard summary.' });
  }
});

app.post('/api/vehicles', requireAuth, async (req: AuthRequest, res) => {
  try {
    const { registrationNumber, vehicleType, modelName } = req.body as {
      registrationNumber?: string;
      vehicleType?: string;
      modelName?: string;
    };
    if (!registrationNumber || !vehicleType) {
      res.status(400).json({ error: 'Vehicle registration and type required.' });
      return;
    }
    const [created] = await db
      .insert(vehicles)
      .values({
        userId: req.authUser!.id,
        registrationNumber: registrationNumber.trim().toUpperCase(),
        vehicleType,
        modelName: modelName?.trim() || 'Bengaluru Vehicle',
      })
      .returning();
    res.status(201).json({ vehicle: created });
  } catch (err) {
    console.error('Add vehicle error:', err);
    res.status(500).json({ error: 'Failed to save vehicle.' });
  }
});

// ==================== OPERATOR DASHBOARD ====================

app.get('/api/operator/dashboard', requireAuth, requireRole(['OPERATOR', 'ADMIN']), async (req: AuthRequest, res) => {
  try {
    const requestedLocId = Number(req.query.locationId);
    const assignments = await db
      .select()
      .from(parkingOperators)
      .where(eq(parkingOperators.userId, req.authUser!.id))
      .limit(1);

    const allLocs = await db.select().from(parkingLocations).orderBy(parkingLocations.id);
    const targetLocation =
      (Number.isFinite(requestedLocId) ? allLocs.find((l) => l.id === requestedLocId) : null) ||
      (assignments[0] ? allLocs.find((l) => l.id === assignments[0].locationId) : null) ||
      allLocs[0];

    if (!targetLocation) {
      res.status(404).json({ error: 'No parking location assigned.' });
      return;
    }

    const slots = await db
      .select()
      .from(parkingSlots)
      .where(eq(parkingSlots.locationId, targetLocation.id))
      .orderBy(parkingSlots.slotCode);

    const locBookings = await db
      .select()
      .from(bookings)
      .where(eq(bookings.locationId, targetLocation.id))
      .orderBy(desc(bookings.createdAt))
      .limit(25);

    const allQr = await db.select().from(qrPasses);
    const qrByBooking = Object.fromEntries(allQr.map((q) => [q.bookingId, q]));
    const slotMap = Object.fromEntries(slots.map((s) => [s.id, s]));

    res.json({
      location: targetLocation,
      allLocations: allLocs,
      slots,
      bookings: locBookings.map((b) => ({
        ...b,
        slotCode: slotMap[b.slotId]?.slotCode ?? '-',
        qrPass: qrByBooking[b.id] ?? null,
      })),
    });
  } catch (err) {
    console.error('Operator dashboard error:', err);
    res.status(500).json({ error: 'Failed to load operator dashboard.' });
  }
});

app.post('/api/operator/verify-qr', requireAuth, requireRole(['OPERATOR', 'ADMIN']), async (req: AuthRequest, res) => {
  try {
    const code = String(req.body?.code || '').trim();
    if (!code) {
      res.status(400).json({ error: 'Enter QR token or Booking ID.' });
      return;
    }

    let parsedToken = code;
    try {
      const json = JSON.parse(code) as { token?: string; bookingCode?: string };
      if (json.token) parsedToken = json.token;
      else if (json.bookingCode) parsedToken = json.bookingCode;
    } catch {
      // plain string token or booking code
    }

    const foundPass = await db
      .select()
      .from(qrPasses)
      .where(or(eq(qrPasses.qrToken, parsedToken), ilike(qrPasses.qrToken, `%${parsedToken}%`)))
      .limit(1);

    let pass = foundPass[0];
    if (!pass) {
      const [bookingByCode] = await db
        .select()
        .from(bookings)
        .where(eq(bookings.bookingCode, parsedToken.toUpperCase()))
        .limit(1);
      if (bookingByCode) {
        const [linkedPass] = await db
          .select()
          .from(qrPasses)
          .where(eq(qrPasses.bookingId, bookingByCode.id))
          .limit(1);
        pass = linkedPass;
      }
    }

    if (!pass) {
      res.status(404).json({ error: 'Invalid QR Pass or Booking ID.' });
      return;
    }

    const [booking] = await db
      .select()
      .from(bookings)
      .where(eq(bookings.id, pass.bookingId))
      .limit(1);

    const [updatedPass] = await db
      .update(qrPasses)
      .set({
        isVerified: true,
        verifiedAt: new Date(),
        verifiedByUserId: req.authUser!.id,
      })
      .where(eq(qrPasses.id, pass.id))
      .returning();

    res.json({ qrPass: updatedPass, booking });
  } catch (err) {
    console.error('Verify QR error:', err);
    res.status(500).json({ error: 'QR verification failed.' });
  }
});

app.post('/api/operator/bookings/:id/entry', requireAuth, requireRole(['OPERATOR', 'ADMIN']), async (req: AuthRequest, res) => {
  try {
    const bookingId = Number(req.params.id);
    const [b] = await db.select().from(bookings).where(eq(bookings.id, bookingId)).limit(1);
    if (!b) {
      res.status(404).json({ error: 'Booking not found.' });
      return;
    }

    await db.update(bookings).set({ status: 'CHECKED_IN' }).where(eq(bookings.id, bookingId));
    await db
      .update(parkingSlots)
      .set({ status: 'OCCUPIED', updatedAt: new Date() })
      .where(eq(parkingSlots.id, b.slotId));
    await db
      .update(qrPasses)
      .set({ isVerified: true, verifiedAt: new Date(), verifiedByUserId: req.authUser!.id })
      .where(eq(qrPasses.bookingId, bookingId));
    await syncLocationAvailability(db, b.locationId);

    res.json({ success: true });
  } catch (err) {
    console.error('Record entry error:', err);
    res.status(500).json({ error: 'Failed to record vehicle entry.' });
  }
});

app.post('/api/operator/bookings/:id/exit', requireAuth, requireRole(['OPERATOR', 'ADMIN']), async (req: AuthRequest, res) => {
  try {
    const bookingId = Number(req.params.id);
    const [b] = await db.select().from(bookings).where(eq(bookings.id, bookingId)).limit(1);
    if (!b) {
      res.status(404).json({ error: 'Booking not found.' });
      return;
    }

    await db
      .update(bookings)
      .set({ status: 'COMPLETED', paymentStatus: 'PAID' })
      .where(eq(bookings.id, bookingId));
    await db
      .update(payments)
      .set({ status: 'SUCCESS' })
      .where(eq(payments.bookingId, bookingId));
    await db
      .update(parkingSlots)
      .set({ status: 'AVAILABLE', updatedAt: new Date() })
      .where(eq(parkingSlots.id, b.slotId));
    await syncLocationAvailability(db, b.locationId);

    res.json({ success: true });
  } catch (err) {
    console.error('Record exit error:', err);
    res.status(500).json({ error: 'Failed to record vehicle exit.' });
  }
});

app.patch('/api/operator/slots/:slotId', requireAuth, requireRole(['OPERATOR', 'ADMIN']), async (req, res) => {
  try {
    const slotId = Number(req.params.slotId);
    const status = String(req.body?.status || '');
    if (!['AVAILABLE', 'OCCUPIED', 'RESERVED', 'OUT_OF_SERVICE'].includes(status)) {
      res.status(400).json({ error: 'Invalid slot status.' });
      return;
    }

    const [updated] = await db
      .update(parkingSlots)
      .set({ status, updatedAt: new Date() })
      .where(eq(parkingSlots.id, slotId))
      .returning();

    if (!updated) {
      res.status(404).json({ error: 'Slot not found.' });
      return;
    }

    await syncLocationAvailability(db, updated.locationId);
    res.json({ slot: updated });
  } catch (err) {
    console.error('Update slot status error:', err);
    res.status(500).json({ error: 'Failed to update slot.' });
  }
});

// ==================== ADMIN DASHBOARD ====================

app.get('/api/admin/overview', requireAuth, requireRole(['ADMIN']), async (_req, res) => {
  try {
    const allUsers = await db
      .select({
        id: users.id,
        fullName: users.fullName,
        email: users.email,
        mobile: users.mobile,
        roleName: users.roleName,
        preferredLanguage: users.preferredLanguage,
        createdAt: users.createdAt,
      })
      .from(users);

    const allLocations = await db.select().from(parkingLocations).orderBy(parkingLocations.id);
    const allSlots = await db.select().from(parkingSlots);
    const allBookings = await db.select().from(bookings).orderBy(desc(bookings.createdAt));
    const allPayments = await db.select().from(payments).orderBy(desc(payments.paidAt));
    const allOperators = await db.select().from(parkingOperators);

    const totalRevenue = allPayments
      .filter((p) => p.status === 'SUCCESS')
      .reduce((acc, p) => acc + p.amount, 0);

    const slotCounts = {
      total: allSlots.length,
      available: allSlots.filter((s) => s.status === 'AVAILABLE').length,
      occupied: allSlots.filter((s) => s.status === 'OCCUPIED').length,
      reserved: allSlots.filter((s) => s.status === 'RESERVED').length,
      outOfService: allSlots.filter((s) => s.status === 'OUT_OF_SERVICE').length,
    };

    const locMap = Object.fromEntries(allLocations.map((l) => [l.id, l]));
    const userMap = Object.fromEntries(allUsers.map((u) => [u.id, u]));

    const revenueByLocality = allLocations.slice(0, 8).map((loc) => {
      const locRev = allBookings
        .filter((b) => b.locationId === loc.id && b.status !== 'CANCELLED')
        .reduce((acc, b) => acc + b.totalAmount, 0);
      return {
        locality: loc.locality,
        revenue: locRev + Math.round((loc.totalSlots - loc.availableSlots) * loc.fourWheelerRate * 1.4),
        occupancyPct: Math.round(((loc.totalSlots - loc.availableSlots) / Math.max(1, loc.totalSlots)) * 100),
      };
    });

    res.json({
      metrics: {
        totalCustomers: allUsers.filter((u) => u.roleName === 'CUSTOMER').length,
        totalLocations: allLocations.length,
        totalSlots: slotCounts.total,
        availableSlots: slotCounts.available,
        occupiedSlots: slotCounts.occupied,
        reservedSlots: slotCounts.reserved,
        activeReservations: allBookings.filter((b) => b.status === 'CONFIRMED' || b.status === 'CHECKED_IN').length,
        totalRevenue,
      },
      revenueByLocality,
      reports: {
        daily: [4200, 5100, 4850, 6200, 7400, 8150, 6900],
        weekly: [31400, 34200, 38900, 42800],
        monthly: [128000, 141500, 152400, 168900, 174200, 189400],
      },
      locations: allLocations,
      customers: allUsers.filter((u) => u.roleName === 'CUSTOMER'),
      operators: allOperators.map((op) => ({
        ...op,
        user: userMap[op.userId] ?? null,
        location: locMap[op.locationId] ?? null,
      })),
      bookings: allBookings.slice(0, 30).map((b) => ({
        ...b,
        customerName: userMap[b.userId]?.fullName ?? 'Guest',
        locationName: locMap[b.locationId]?.nameEn ?? '-',
      })),
      payments: allPayments.slice(0, 30),
    });
  } catch (err) {
    console.error('Admin overview error:', err);
    res.status(500).json({ error: 'Failed to load admin overview.' });
  }
});

app.post('/api/admin/locations', requireAuth, requireRole(['ADMIN']), async (req, res) => {
  try {
    const {
      nameKn,
      nameEn,
      locality,
      addressKn,
      addressEn,
      landmark,
      latitude,
      longitude,
      totalSlots,
      twoWheelerRate,
      fourWheelerRate,
      parkingType,
      operatingHours,
    } = req.body as Record<string, unknown>;

    if (!nameEn || !locality || !addressEn) {
      res.status(400).json({ error: 'Location name, locality, and address are required.' });
      return;
    }

    const countSlots = Math.min(32, Math.max(4, Number(totalSlots) || 12));
    const slug = `${String(locality).toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now().toString().slice(-4)}`;

    const [created] = await db
      .insert(parkingLocations)
      .values({
        slug,
        nameKn: String(nameKn || nameEn),
        nameEn: String(nameEn),
        locality: String(locality),
        addressKn: String(addressKn || addressEn),
        addressEn: String(addressEn),
        landmark: String(landmark || locality),
        latitude: Number(latitude) || 12.9716,
        longitude: Number(longitude) || 77.5946,
        totalSlots: countSlots,
        availableSlots: countSlots,
        twoWheelerRate: Number(twoWheelerRate) || 20,
        fourWheelerRate: Number(fourWheelerRate) || 40,
        parkingType: String(parkingType || 'MULTI_LEVEL'),
        operatingHours: String(operatingHours || '24 Hours'),
        distanceKm: 2.5,
        imageUrl: '/src/assets/images/hero_bengaluru_parking_1796990750141.jpg',
      })
      .returning();

    const slotRows = Array.from({ length: countSlots }, (_, idx) => {
      const i = idx + 1;
      const isTW = i <= Math.floor(countSlots / 2);
      return {
        locationId: created.id,
        slotCode: `${isTW ? 'TW' : 'FW'}-${String(i).padStart(2, '0')}`,
        floor: isTW ? 'G-Level' : 'B1-Level',
        vehicleType: isTW ? 'TWO_WHEELER' : 'FOUR_WHEELER',
        status: 'AVAILABLE',
        sensorId: `ESP32-${created.id}-${String(i).padStart(2, '0')}`,
      };
    });

    await db.insert(parkingSlots).values(slotRows);
    res.status(201).json({ location: created });
  } catch (err) {
    console.error('Create location error:', err);
    res.status(500).json({ error: 'Failed to create location.' });
  }
});

app.patch('/api/admin/locations/:id', requireAuth, requireRole(['ADMIN']), async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { twoWheelerRate, fourWheelerRate, operatingHours, isActive } = req.body as {
      twoWheelerRate?: number;
      fourWheelerRate?: number;
      operatingHours?: string;
      isActive?: boolean;
    };

    const [updated] = await db
      .update(parkingLocations)
      .set({
        ...(twoWheelerRate !== undefined ? { twoWheelerRate: Number(twoWheelerRate) } : {}),
        ...(fourWheelerRate !== undefined ? { fourWheelerRate: Number(fourWheelerRate) } : {}),
        ...(operatingHours !== undefined ? { operatingHours } : {}),
        ...(isActive !== undefined ? { isActive } : {}),
      })
      .where(eq(parkingLocations.id, id))
      .returning();

    if (!updated) {
      res.status(404).json({ error: 'Location not found.' });
      return;
    }
    res.json({ location: updated });
  } catch (err) {
    console.error('Update location error:', err);
    res.status(500).json({ error: 'Failed to update location.' });
  }
});

app.delete('/api/admin/locations/:id', requireAuth, requireRole(['ADMIN']), async (req, res) => {
  try {
    const id = Number(req.params.id);
    await db.update(parkingLocations).set({ isActive: false }).where(eq(parkingLocations.id, id));
    res.json({ success: true });
  } catch (err) {
    console.error('Delete location error:', err);
    res.status(500).json({ error: 'Failed to deactivate location.' });
  }
});

// ==================== IoT SENSOR REST APIs (ESP32 / ARDUINO READY) ====================

app.post('/api/iot/sensor-update', async (req, res) => {
  try {
    const { sensorId, locationId, status, batteryPct } = req.body as {
      sensorId?: string;
      locationId?: number;
      status?: 'AVAILABLE' | 'OCCUPIED' | 'OUT_OF_SERVICE';
      batteryPct?: number;
    };

    if (!sensorId || !status || !['AVAILABLE', 'OCCUPIED', 'OUT_OF_SERVICE'].includes(status)) {
      res.status(400).json({ error: 'sensorId and valid status (AVAILABLE | OCCUPIED | OUT_OF_SERVICE) required.' });
      return;
    }

    const [slot] = await db
      .select()
      .from(parkingSlots)
      .where(
        locationId
          ? and(eq(parkingSlots.sensorId, sensorId), eq(parkingSlots.locationId, Number(locationId)))
          : eq(parkingSlots.sensorId, sensorId)
      )
      .limit(1);

    if (!slot) {
      res.status(404).json({ error: 'Sensor ID not registered.' });
      return;
    }

    await db.insert(sensorData).values({
      sensorId,
      locationId: slot.locationId,
      slotId: slot.id,
      reportedStatus: status,
      batteryPct: Number(batteryPct) || 95,
    });

    // Respect RESERVED state unless sensor forces OCCUPIED
    if (slot.status !== 'RESERVED' || status === 'OCCUPIED') {
      await db
        .update(parkingSlots)
        .set({ status, updatedAt: new Date() })
        .where(eq(parkingSlots.id, slot.id));
    }

    const availableSlots = await syncLocationAvailability(db, slot.locationId);
    res.json({
      accepted: true,
      sensorId,
      slotCode: slot.slotCode,
      newStatus: status,
      availableSlots,
    });
  } catch (err) {
    console.error('IoT sensor update error:', err);
    res.status(500).json({ error: 'Failed to process sensor update.' });
  }
});

app.get('/api/iot/logs', async (_req, res) => {
  try {
    const logs = await db.select().from(sensorData).orderBy(desc(sensorData.recordedAt)).limit(20);
    res.json({ logs });
  } catch (err) {
    console.error('IoT logs fetch error:', err);
    res.status(500).json({ error: 'Failed to fetch sensor telemetry logs.' });
  }
});

// ==================== SMART ANALYTICS & GEMINI AI ASSISTANT ====================

app.get('/api/analytics/smart-insights', async (_req, res) => {
  try {
    const allLocs = await db.select().from(parkingLocations).where(eq(parkingLocations.isActive, true));
    const sortedByAvail = [...allLocs].sort((a, b) => b.availableSlots - a.availableSlots);

    res.json({
      peakHours: [
        { hour: '08:00', occupancyPct: 58 },
        { hour: '10:00', occupancyPct: 84 },
        { hour: '12:00', occupancyPct: 79 },
        { hour: '14:00', occupancyPct: 71 },
        { hour: '16:00', occupancyPct: 76 },
        { hour: '18:00', occupancyPct: 93 },
        { hour: '20:00', occupancyPct: 86 },
        { hour: '22:00', occupancyPct: 44 },
      ],
      corridorForecast: [
        {
          corridor: 'Majestic & KSR Railway Hub',
          currentLoadPct: 78,
          predictedNext2HrPct: 88,
          trend: 'RISING',
        },
        {
          corridor: 'MG Road & Brigade Road',
          currentLoadPct: 72,
          predictedNext2HrPct: 91,
          trend: 'PEAK',
        },
        {
          corridor: 'Indiranagar 100ft & Metro',
          currentLoadPct: 64,
          predictedNext2HrPct: 75,
          trend: 'MODERATE',
        },
        {
          corridor: 'Whitefield ITPL & Electronic City',
          currentLoadPct: 59,
          predictedNext2HrPct: 52,
          trend: 'EASING',
        },
      ],
      recommendedHubs: sortedByAvail.slice(0, 4),
    });
  } catch (err) {
    console.error('Smart analytics error:', err);
    res.status(500).json({ error: 'Failed to compute parking predictions.' });
  }
});

app.post('/api/assistant', async (req, res) => {
  try {
    const { message, language } = req.body as { message?: string; language?: 'kn' | 'en' };
    if (!message || !message.trim()) {
      res.status(400).json({ error: 'Message is required.' });
      return;
    }

    const locs = await db.select().from(parkingLocations).where(eq(parkingLocations.isActive, true));
    const liveSummary = locs
      .map(
        (l) =>
          `- ${l.nameEn} (${l.nameKn}), Locality: ${l.locality}, Available: ${l.availableSlots}/${l.totalSlots}, 2W: ₹${l.twoWheelerRate}/hr, 4W: ₹${l.fourWheelerRate}/hr, Hours: ${l.operatingHours}`
      )
      .join('\n');

    const apiKey = process.env['GEMINI_API_KEY'];
    if (!apiKey) {
      res.status(503).json({
        error: 'Gemini AI key is not configured in Secrets. Configure GEMINI_API_KEY to use live AI responses.',
      });
      return;
    }

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    const preferredLang = language === 'en' ? 'English' : 'Kannada (ಕನ್ನಡ)';
    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: message.trim(),
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        systemInstruction: `You are NammaPark Bengaluru's helpful bilingual Smart Parking Assistant.
Respond primarily in ${preferredLang} (unless the user explicitly writes in the other language, in which case match the user's language naturally using simple, polite Bengaluru Kannada or clear English).
Keep answers concise, factual, and grounded ONLY in the live Bengaluru parking data below. Mention clearly that sample demonstration tariffs and availability are shown (not official BBMP live feeds).

Live Demonstration Parking Hubs in Bengaluru:
${liveSummary}`,
      },
    });

    res.json({ reply: response.text ?? '' });
  } catch (err) {
    console.error('Gemini assistant error:', err);
    res.status(500).json({
      error: 'Unable to reach AI parking assistant right now. Please try again.',
    });
  }
});

// ==================== VITE / STATIC SERVING ====================

async function startServer() {
  const isProd = process.env['NODE_ENV'] === 'production';

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const port = Number(process.env['PORT']) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`NammaPark Bengaluru server listening on http://0.0.0.0:${port}`);
  });
}

startServer();
