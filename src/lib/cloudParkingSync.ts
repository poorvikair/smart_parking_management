import QRCode from 'qrcode';
import type { User as FirebaseUser } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import type {
  BookingRecord,
  Lang,
  ParkingLocationItem,
  ParkingSlotItem,
  UserProfile,
  VehicleCategory,
} from '../types/parking.ts';
import { isValidIndianVehicleReg } from './locale.ts';
import { OperationType, db, handleFirestoreError } from './firebase.ts';

const ADMIN_EMAIL = 'poorvikair80@gmail.com';

export interface CloudSlotState {
  slotKey: string;
  visibility: 'SHARED_BAY';
  locationId: number;
  slotCode: string;
  status: 'AVAILABLE' | 'RESERVED' | 'OCCUPIED' | 'OUT_OF_SERVICE';
  bookedByUid: string | null;
  bookingId: string | null;
  bookingDate: string | null;
  entryTime: string | null;
  exitTime: string | null;
  updatedAt?: unknown;
}

export interface CloudBookingDoc {
  bookingId: string;
  bookingCode: string;
  userId: string;
  userName: string;
  locationId: number;
  slotKey: string;
  slotCode: string;
  vehicleNumber: string;
  vehicleType: 'TWO_WHEELER' | 'FOUR_WHEELER';
  vehicleCategory: VehicleCategory;
  bookingDate: string;
  entryTime: string;
  exitTime: string;
  durationHours: number;
  hourlyRateInr: number;
  totalAmount: number;
  paymentMethod: 'UPI' | 'CARD' | 'CASH';
  paymentStatus: 'PAID' | 'PENDING' | 'REFUNDED';
  maskedDetail: string;
  transactionId: string;
  qrToken: string;
  status: 'CONFIRMED' | 'CHECKED_IN' | 'COMPLETED' | 'CANCELLED';
  createdAt?: { toDate?: () => Date } | string | null;
  updatedAt?: { toDate?: () => Date } | string | null;
}

export function makeSlotKey(locationId: number, slotCode: string): string {
  const safeCode = slotCode.toUpperCase().replace(/[^A-Z0-9-]/g, '');
  return `loc_${locationId}_slot_${safeCode}`;
}

export function isCloudSlotConflictError(err: unknown): boolean {
  if (!(err instanceof Error)) return false;
  return (
    err.message.includes('already booked') ||
    err.message.includes('just booked') ||
    err.message.includes('Missing or insufficient permissions')
  );
}

export async function upsertCloudUserProfile(
  fbUser: FirebaseUser,
  preferredLanguage: Lang
): Promise<UserProfile> {
  const path = `users/${fbUser.uid}`;
  const ref = doc(db, 'users', fbUser.uid);
  const email = (fbUser.email || '').trim().slice(0, 160);
  const fullName = (fbUser.displayName || email.split('@')[0] || 'Bengaluru Commuter')
    .trim()
    .slice(0, 120);
  const isOwnerAdmin = fbUser.emailVerified && email === ADMIN_EMAIL;

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid: fbUser.uid,
        fullName,
        email,
        preferredLanguage,
        roleName: 'CUSTOMER',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return {
        id: 1000,
        uid: fbUser.uid,
        fullName,
        email,
        mobile: '',
        preferredLanguage,
        roleName: isOwnerAdmin ? 'ADMIN' : 'CUSTOMER',
      };
    }

    const data = snap.data() as {
      uid: string;
      fullName: string;
      email: string;
      preferredLanguage: Lang;
      roleName: 'CUSTOMER' | 'OPERATOR' | 'ADMIN';
    };

    return {
      id: 1000,
      uid: data.uid,
      fullName: data.fullName || fullName,
      email: data.email || email,
      mobile: '',
      preferredLanguage: data.preferredLanguage === 'en' ? 'en' : 'kn',
      roleName: isOwnerAdmin ? 'ADMIN' : data.roleName,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export function subscribeCloudSlotStates(
  onUpdate: (slotMap: Record<string, CloudSlotState>) => void,
  onError?: (message: string) => void
): Unsubscribe {
  const path = 'slotStates';
  const q = query(
    collection(db, path),
    where('visibility', '==', 'SHARED_BAY'),
    limit(150)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const map: Record<string, CloudSlotState> = {};
      snapshot.forEach((docSnap) => {
        const d = docSnap.data() as CloudSlotState;
        map[d.slotKey] = d;
      });
      onUpdate(map);
    },
    (error) => {
      if (onError) {
        onError(error.message || 'Unable to sync live parking slots.');
      }
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeCloudUserBookings(
  uid: string,
  onUpdate: (bookings: CloudBookingDoc[]) => void,
  onError?: (message: string) => void
): Unsubscribe {
  const path = 'bookings';
  const q = query(collection(db, path), where('userId', '==', uid), limit(50));
  return onSnapshot(
    q,
    (snapshot) => {
      const list: CloudBookingDoc[] = [];
      snapshot.forEach((docSnap) => {
        list.push(docSnap.data() as CloudBookingDoc);
      });
      list.sort((a, b) => {
        const ta =
          typeof a.createdAt === 'object' && a.createdAt?.toDate
            ? a.createdAt.toDate().getTime()
            : 0;
        const tb =
          typeof b.createdAt === 'object' && b.createdAt?.toDate
            ? b.createdAt.toDate().getTime()
            : 0;
        return tb - ta;
      });
      onUpdate(list);
    },
    (error) => {
      if (onError) {
        onError(error.message || 'Unable to sync your bookings.');
      }
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function createCloudBookingAtomic(input: {
  fbUser: FirebaseUser;
  userName: string;
  location: ParkingLocationItem;
  slot: ParkingSlotItem;
  vehicleNumber: string;
  vehicleCategory: VehicleCategory;
  bookingDate: string;
  entryTime: string;
  exitTime: string;
  durationHours: number;
  paymentMethod: 'UPI' | 'CARD' | 'CASH';
  paymentDetail: string;
}): Promise<{
  booking: BookingRecord;
  qrDataUrl: string;
  slotCode: string;
  payment: { transactionId: string; method: string; maskedDetail: string; amount: number };
}> {
  const cleanReg = input.vehicleNumber.trim().toUpperCase().replace(/\s+/g, '');
  if (!isValidIndianVehicleReg(cleanReg)) {
    throw new Error('Invalid Indian vehicle registration format (e.g. KA03AB1234).');
  }

  const slotKey = makeSlotKey(input.location.id, input.slot.slotCode);
  const randSuffix = `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  const bookingId = `bk_${randSuffix}`;
  const bookingCode = `BLR-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
  const qrToken = `NP-QR-${bookingCode}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
  const transactionId = `${input.paymentMethod}-BLR-${Math.floor(1000000 + Math.random() * 9000000)}`;
  const paymentStatus: 'PAID' | 'PENDING' = input.paymentMethod === 'CASH' ? 'PENDING' : 'PAID';

  let maskedDetail = 'Pay at Entry Gate (Cash)';
  if (input.paymentMethod === 'UPI') {
    const [handle, bank] = (input.paymentDetail || 'commuter@okicici').split('@');
    maskedDetail = `${(handle || 'user').slice(0, 3)}***@${bank || 'upi'}`;
  } else if (input.paymentMethod === 'CARD') {
    const digits = (input.paymentDetail || '4821').replace(/\D/g, '');
    maskedDetail = `CARD **** ${digits.slice(-4).padStart(4, '0')}`;
  }

  const safeDuration = Math.max(1, Math.min(24, Math.round(input.durationHours)));
  const hourlyRateInr = Math.max(
    10,
    Math.min(
      500,
      input.slot.hourlyRateInr ??
        (input.vehicleCategory === 'TWO_WHEELER'
          ? input.location.twoWheelerRate
          : input.location.fourWheelerRate)
    )
  );
  const totalAmount = hourlyRateInr * safeDuration;
  const vehicleType: 'TWO_WHEELER' | 'FOUR_WHEELER' =
    input.vehicleCategory === 'TWO_WHEELER' ? 'TWO_WHEELER' : 'FOUR_WHEELER';

  const slotRef = doc(db, 'slotStates', slotKey);
  const bookingRef = doc(db, 'bookings', bookingId);

  try {
    await runTransaction(db, async (tx) => {
      const slotSnap = await tx.get(slotRef);
      if (slotSnap.exists()) {
        const cur = slotSnap.data() as CloudSlotState;
        if (cur.status !== 'AVAILABLE') {
          throw new Error(
            `Slot ${input.slot.slotCode} was already booked from another device or account. Please pick a green available bay.`
          );
        }
      }

      tx.set(bookingRef, {
        bookingId,
        bookingCode,
        userId: input.fbUser.uid,
        userName: input.userName.trim().slice(0, 120) || 'Bengaluru Commuter',
        locationId: input.location.id,
        slotKey,
        slotCode: input.slot.slotCode.toUpperCase(),
        vehicleNumber: cleanReg.slice(0, 20),
        vehicleType,
        vehicleCategory: input.vehicleCategory,
        bookingDate: input.bookingDate.slice(0, 10),
        entryTime: input.entryTime.slice(0, 5),
        exitTime: input.exitTime.slice(0, 5),
        durationHours: safeDuration,
        hourlyRateInr,
        totalAmount,
        paymentMethod: input.paymentMethod,
        paymentStatus,
        maskedDetail: maskedDetail.slice(0, 60),
        transactionId: transactionId.slice(0, 48),
        qrToken: qrToken.slice(0, 80),
        status: 'CONFIRMED',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      tx.set(slotRef, {
        slotKey,
        visibility: 'SHARED_BAY',
        locationId: input.location.id,
        slotCode: input.slot.slotCode.toUpperCase(),
        status: 'RESERVED',
        bookedByUid: input.fbUser.uid,
        bookingId,
        bookingDate: input.bookingDate.slice(0, 10),
        entryTime: input.entryTime.slice(0, 5),
        exitTime: input.exitTime.slice(0, 5),
        updatedAt: serverTimestamp(),
      });
    });
  } catch (err) {
    if (err instanceof Error && err.message.includes('already booked')) {
      throw err;
    }
    handleFirestoreError(err, OperationType.WRITE, `slotStates/${slotKey}`);
  }

  const qrDataUrl = await QRCode.toDataURL(
    JSON.stringify({
      token: qrToken,
      bookingCode,
      vehicle: cleanReg,
      slot: input.slot.slotCode,
    }),
    { width: 240, margin: 1 }
  );

  const numericId = Math.floor(Date.now() % 100000000);
  const payment = {
    transactionId,
    method: input.paymentMethod,
    status: input.paymentMethod === 'CASH' ? 'PENDING' : 'SUCCESS',
    maskedDetail,
    amount: totalAmount,
  };

  const booking: BookingRecord = {
    id: numericId,
    bookingCode,
    userId: 1000,
    locationId: input.location.id,
    slotId: input.slot.id,
    originalSlotId: input.slot.id,
    vehicleNumber: cleanReg,
    vehicleType,
    vehicleCategory: input.vehicleCategory,
    bookingDate: input.bookingDate,
    entryTime: input.entryTime,
    exitTime: input.exitTime,
    durationHours: safeDuration,
    originalHourlyRateInr: hourlyRateInr,
    totalAmount,
    status: 'CONFIRMED',
    paymentStatus,
    createdAt: new Date().toISOString(),
    location: input.location,
    slot: input.slot,
    payment,
    qrPass: {
      id: numericId,
      bookingId: numericId,
      qrToken,
      customerName: input.userName,
      vehicleNumber: cleanReg,
      locationName: input.location.nameEn,
      slotCode: input.slot.slotCode,
      entryTime: `${input.bookingDate} ${input.entryTime}`,
      exitTime: `${input.bookingDate} ${input.exitTime}`,
      paymentStatus,
      isVerified: false,
    },
    qrDataUrl,
  };

  return {
    booking,
    qrDataUrl,
    slotCode: input.slot.slotCode,
    payment,
  };
}

export async function cancelCloudBookingAtomic(
  bookingId: string,
  slotKey: string,
  uid: string
): Promise<void> {
  const bookingRef = doc(db, 'bookings', bookingId);
  const slotRef = doc(db, 'slotStates', slotKey);

  try {
    await runTransaction(db, async (tx) => {
      const bSnap = await tx.get(bookingRef);
      if (!bSnap.exists()) throw new Error('Booking not found.');
      const b = bSnap.data() as CloudBookingDoc;
      if (b.userId !== uid) throw new Error('Only the booking owner can cancel this booking.');
      if (b.status !== 'CONFIRMED') throw new Error('Only active confirmed bookings can be cancelled.');

      tx.update(bookingRef, {
        status: 'CANCELLED',
        paymentStatus: 'REFUNDED',
        updatedAt: serverTimestamp(),
      });

      const sSnap = await tx.get(slotRef);
      if (sSnap.exists()) {
        const s = sSnap.data() as CloudSlotState;
        if (s.bookedByUid === uid && s.bookingId === bookingId) {
          tx.update(slotRef, {
            status: 'AVAILABLE',
            bookedByUid: null,
            bookingId: null,
            bookingDate: null,
            entryTime: null,
            exitTime: null,
            updatedAt: serverTimestamp(),
          });
        }
      }
    });
  } catch (err) {
    if (err instanceof Error && (err.message.includes('Booking not found') || err.message.includes('Only '))) {
      throw err;
    }
    handleFirestoreError(err, OperationType.WRITE, `bookings/${bookingId}`);
  }
}
