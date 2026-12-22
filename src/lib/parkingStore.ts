import QRCode from 'qrcode';
import type {
  BookingRecord,
  Lang,
  ParkingLocationItem,
  ParkingSlotItem,
  QrPassItem,
  ReliabilityReport,
  RescueAlternative,
  RescueReason,
  RescueRequestItem,
  UserProfile,
  VehicleCategory,
} from '../types/parking.ts';
import { RESCUE_REASON_LABELS } from '../types/parking.ts';
import { canSlotFitCategory, isValidIndianVehicleReg } from './locale.ts';

export const PARKING_STORAGE_KEY = 'nammablr_smart_parking_v3';
const STORAGE_KEY = PARKING_STORAGE_KEY;
const SESSION_USER_KEY = 'nammablr_current_user_id';
const MIN_RELIABILITY_HISTORY = 5;
export const PARK_RESCUE_SUCCESS_MESSAGE =
  'ParkRescue Successful! Your parking reservation has been transferred.';

export interface StoredUser extends UserProfile {
  password: string;
}

export interface StoredVehicle {
  id: number;
  userId: number;
  registrationNumber: string;
  vehicleType: 'TWO_WHEELER' | 'FOUR_WHEELER';
  modelName: string;
}

export interface StoredNotification {
  id: number;
  userId: number;
  titleKn: string;
  titleEn: string;
  messageKn: string;
  messageEn: string;
  isRead: boolean;
  createdAt: string;
}

export interface StoredSensorLog {
  id: number;
  sensorId: string;
  locationId: number;
  slotId: number;
  reportedStatus: string;
  batteryPct: number;
  recordedAt: string;
}

interface ParkingDatabase {
  users: StoredUser[];
  locations: ParkingLocationItem[];
  slots: ParkingSlotItem[];
  vehicles: StoredVehicle[];
  bookings: BookingRecord[];
  rescueRequests: RescueRequestItem[];
  notifications: StoredNotification[];
  sensorLogs: StoredSensorLog[];
  nextId: number;
}

const SEED_LOCATIONS_META = [
  {
    slug: 'jayanagar-4th-block',
    nameKn: 'ಜಯನಗರ 4ನೇ ಬ್ಲಾಕ್ ಕಾಂಪ್ಲೆಕ್ಸ್ ಪಾರ್ಕಿಂಗ್',
    nameEn: 'Jayanagar 4th Block Shopping Plaza',
    locality: 'Jayanagar',
    addressKn: '11ನೇ ಮುಖ್ಯ ರಸ್ತೆ, ಬಿಡಿಎ ಕಾಂಪ್ಲೆಕ್ಸ್ ಆವರಣ, ಬೆಂಗಳೂರು 560011',
    addressEn: '11th Main Road, BDA Complex Precinct, Jayanagar, Bengaluru 560011',
    landmark: 'Jayanagar Shopping Complex',
    latitude: 12.9250,
    longitude: 77.5838,
    totalSlots: 14,
    twoWheelerRate: 15,
    fourWheelerRate: 35,
    parkingType: 'MULTI_LEVEL',
    operatingHours: '06:00 - 22:30',
    distanceKm: 2.8,
    imageUrl: '/src/assets/images/hero_bengaluru_parking_1796990750141.jpg',
  },
  {
    slug: 'koramangala-4th-block',
    nameKn: 'ಕೋರಮಂಗಲ 4ನೇ ಬ್ಲಾಕ್ ಸ್ಮಾರ್ಟ್ ಪಾರ್ಕ್',
    nameEn: 'Koramangala 4th Block Smart Park',
    locality: 'Koramangala',
    addressKn: '80 ಅಡಿ ರಸ್ತೆ, ಸೋನಿ ವರ್ಲ್ಡ್ ಜಂಕ್ಷನ್ ಹತ್ತಿರ, ಬೆಂಗಳೂರು 560034',
    addressEn: '80 Feet Road, Near Sony World Signal, Koramangala, Bengaluru 560034',
    landmark: 'Sony World Junction',
    latitude: 12.9352,
    longitude: 77.6245,
    totalSlots: 12,
    twoWheelerRate: 20,
    fourWheelerRate: 40,
    parkingType: 'SURFACE',
    operatingHours: '24 Hours',
    distanceKm: 3.1,
    imageUrl: '/src/assets/images/operator_scanner_bay_1796990750683.jpg',
  },
  {
    slug: 'indiranagar-100ft',
    nameKn: 'ಇಂದಿರಾನಗರ 100 ಫೀಟ್ ರೋಡ್ ಡೆಕ್',
    nameEn: 'Indiranagar 100ft Road Smart Deck',
    locality: 'Indiranagar',
    addressKn: '100 ಅಡಿ ರಸ್ತೆ, ಸಿಎಂಎಚ್ ರಸ್ತೆ ಜಂಕ್ಷನ್, ಬೆಂಗಳೂರು 560038',
    addressEn: '100 Feet Road, CMH Road Junction, Indiranagar, Bengaluru 560038',
    landmark: 'Indiranagar Metro Station',
    latitude: 12.9784,
    longitude: 77.6408,
    totalSlots: 14,
    twoWheelerRate: 20,
    fourWheelerRate: 40,
    parkingType: 'METRO_HUB',
    operatingHours: '06:00 - 23:45',
    distanceKm: 2.3,
    imageUrl: '/src/assets/images/metro_hub_parking_1796990750691.jpg',
  },
  {
    slug: 'whitefield-itpl',
    nameKn: 'ವೈಟ್‌ಫೀಲ್ಡ್ ಐಟಿಪಿಎಲ್ ಮೆಟ್ರೋ ಪಾರ್ಕಿಂಗ್',
    nameEn: 'Whitefield ITPL Metro Park',
    locality: 'Whitefield',
    addressKn: 'ಐಟಿಪಿಎಲ್ ಮುಖ್ಯ ರಸ್ತೆ, ಪಟ್ಟಂದೂರು ಅಗ್ರಹಾರ, ಬೆಂಗಳೂರು 560066',
    addressEn: 'ITPL Main Road, Pattandur Agrahara, Whitefield, Bengaluru 560066',
    landmark: 'Pattandur Agrahara Metro Station',
    latitude: 12.9855,
    longitude: 77.7365,
    totalSlots: 14,
    twoWheelerRate: 20,
    fourWheelerRate: 40,
    parkingType: 'METRO_HUB',
    operatingHours: '24 Hours',
    distanceKm: 13.8,
    imageUrl: '/src/assets/images/ev_smart_parking_1796990751689.jpg',
  },
  {
    slug: 'electronic-city-p1',
    nameKn: 'ಎಲೆಕ್ಟ್ರಾನಿಕ್ ಸಿಟಿ ಟೆಕ್ ಕಾರಿಡಾರ್ ಹಬ್',
    nameEn: 'Electronic City Tech Corridor Hub',
    locality: 'Electronic City',
    addressKn: 'ಹೊಸೂರು ಮುಖ್ಯ ರಸ್ತೆ, ಹಂತ 1, ಬೆಂಗಳೂರು 560100',
    addressEn: 'Hosur Main Road, Phase 1, Electronic City, Bengaluru 560100',
    landmark: 'Infosys Gate 2 & Toll Plaza',
    latitude: 12.8452,
    longitude: 77.6602,
    totalSlots: 14,
    twoWheelerRate: 20,
    fourWheelerRate: 40,
    parkingType: 'MULTI_LEVEL',
    operatingHours: '24 Hours',
    distanceKm: 11.4,
    imageUrl: '/src/assets/images/ev_smart_parking_1796990751689.jpg',
  },
  {
    slug: 'btm-layout-2nd',
    nameKn: 'ಬಿಟಿಎಂ ಲೇಔಟ್ 2ನೇ ಹಂತ ಸ್ಮಾರ್ಟ್ ಹಬ್',
    nameEn: 'BTM Layout 2nd Stage Smart Hub',
    locality: 'BTM Layout',
    addressKn: '16ನೇ ಮುಖ್ಯ ರಸ್ತೆ, ಬಿಟಿಎಂ 2ನೇ ಹಂತ, ಬೆಂಗಳೂರು 560076',
    addressEn: '16th Main Road, BTM 2nd Stage, Bengaluru 560076',
    landmark: 'Udupi Garden Signal',
    latitude: 12.9166,
    longitude: 77.6101,
    totalSlots: 12,
    twoWheelerRate: 20,
    fourWheelerRate: 30,
    parkingType: 'SURFACE',
    operatingHours: '06:00 - 23:00',
    distanceKm: 4.9,
    imageUrl: '/src/assets/images/metro_hub_parking_1796990750691.jpg',
  },
];

function createInitialDatabase(): ParkingDatabase {
  const users: StoredUser[] = [
    {
      id: 1,
      uid: 'demo_customer_ravi',
      fullName: 'ರವಿ ಕುಮಾರ್ (Ravi Kumar)',
      email: 'ravi.kumar@nammablr.in',
      mobile: '+919845011223',
      password: 'Parking@123',
      preferredLanguage: 'kn',
      roleName: 'CUSTOMER',
    },
    {
      id: 2,
      uid: 'demo_operator_manjunath',
      fullName: 'ಮಂಜುನಾಥ್ ಗೌಡ (Manjunath Gowda)',
      email: 'operator@nammablr.in',
      mobile: '+919845022334',
      password: 'Operator@123',
      preferredLanguage: 'kn',
      roleName: 'OPERATOR',
    },
    {
      id: 3,
      uid: 'demo_admin_kavya',
      fullName: 'ಕಾವ್ಯ ಶೆಟ್ಟಿ (Kavya Shetty)',
      email: 'admin@nammablr.in',
      mobile: '+919845033445',
      password: 'Admin@123',
      preferredLanguage: 'kn',
      roleName: 'ADMIN',
    },
  ];

  const locations: ParkingLocationItem[] = [];
  const slots: ParkingSlotItem[] = [];
  let slotIdCounter = 1;

  SEED_LOCATIONS_META.forEach((meta, locIdx) => {
    const locId = locIdx + 1;
    const locSlots: ParkingSlotItem[] = [];
    const isJayanagar = meta.slug === 'jayanagar-4th-block';

    if (isJayanagar) {
      // Exact Jayanagar Demonstration Scenario Slots
      locSlots.push(
        {
          id: slotIdCounter++,
          locationId: locId,
          slotCode: 'A12',
          floor: 'Level 1',
          vehicleType: 'FOUR_WHEELER',
          vehicleCategory: 'SEDAN',
          status: 'RESERVED',
          hourlyRateInr: 30,
          distanceFromHubMeters: 0,
          maxDurationHours: 24,
          accessibleBay: true,
          evCharger: false,
          coveredBay: true,
          sensorId: 'ESP32-JAY-A12',
          updatedAt: new Date().toISOString(),
        },
        {
          id: slotIdCounter++,
          locationId: locId,
          slotCode: 'B05',
          floor: 'Level 1',
          vehicleType: 'FOUR_WHEELER',
          vehicleCategory: 'SEDAN',
          status: 'AVAILABLE',
          hourlyRateInr: 30,
          distanceFromHubMeters: 100,
          maxDurationHours: 24,
          accessibleBay: true,
          evCharger: false,
          coveredBay: true,
          sensorId: 'ESP32-JAY-B05',
          updatedAt: new Date().toISOString(),
        },
        {
          id: slotIdCounter++,
          locationId: locId,
          slotCode: 'C08',
          floor: 'Ground',
          vehicleType: 'FOUR_WHEELER',
          vehicleCategory: 'SEDAN',
          status: 'AVAILABLE',
          hourlyRateInr: 25,
          distanceFromHubMeters: 250,
          maxDurationHours: 24,
          accessibleBay: false,
          evCharger: false,
          coveredBay: true,
          sensorId: 'ESP32-JAY-C08',
          updatedAt: new Date().toISOString(),
        },
        {
          id: slotIdCounter++,
          locationId: locId,
          slotCode: 'D11',
          floor: 'Level 2',
          vehicleType: 'FOUR_WHEELER',
          vehicleCategory: 'SUV',
          status: 'AVAILABLE',
          hourlyRateInr: 40,
          distanceFromHubMeters: 400,
          maxDurationHours: 24,
          accessibleBay: true,
          evCharger: true,
          coveredBay: true,
          sensorId: 'ESP32-JAY-D11',
          updatedAt: new Date().toISOString(),
        }
      );
    }

    const startIdx = isJayanagar ? 5 : 1;
    for (let i = startIdx; i <= meta.totalSlots; i++) {
      const isTW = i <= Math.floor(meta.totalSlots / 2);
      const prefix = isTW ? 'TW' : 'FW';
      const num = String(i).padStart(2, '0');
      let status: ParkingSlotItem['status'] = 'AVAILABLE';
      if (i % 5 === 0) status = 'OCCUPIED';
      else if (i % 7 === 0) status = 'RESERVED';
      else if (i === meta.totalSlots && locIdx % 3 === 0) status = 'OUT_OF_SERVICE';

      const category: VehicleCategory = isTW
        ? 'TWO_WHEELER'
        : i % 4 === 0
          ? 'ELECTRIC_VEHICLE'
          : i % 3 === 0
            ? 'SUV'
            : i % 2 === 0
              ? 'SEDAN'
              : 'HATCHBACK';

      locSlots.push({
        id: slotIdCounter++,
        locationId: locId,
        slotCode: `${prefix}-${num}`,
        floor: isTW ? 'G-Level' : 'B1-Level',
        vehicleType: isTW ? 'TWO_WHEELER' : 'FOUR_WHEELER',
        vehicleCategory: category,
        status,
        hourlyRateInr: isTW ? meta.twoWheelerRate : meta.fourWheelerRate,
        distanceFromHubMeters: 60 + (i % 6) * 55,
        maxDurationHours: 24,
        accessibleBay: i % 2 === 0,
        evCharger: category === 'ELECTRIC_VEHICLE',
        coveredBay: true,
        sensorId: `ESP32-${meta.slug.slice(0, 3).toUpperCase()}-${num}`,
        updatedAt: new Date().toISOString(),
      });
    }

    // Transparent reliability history (BTM Layout intentionally < 5 -> "Insufficient data")
    const insufficient = meta.slug === 'btm-layout-2nd';
    const completedReservations = insufficient ? 2 : isJayanagar ? 42 : 18 + ((locIdx * 7) % 28);
    const verifiedFailures = insufficient ? 0 : isJayanagar ? 3 : 1 + (locIdx % 3);
    const successfulRecoveries = insufficient ? 0 : isJayanagar ? 3 : Math.max(0, verifiedFailures - (locIdx % 2));
    const repeatedAvailabilityIncidents = insufficient ? 0 : meta.slug === 'electronic-city-p1' ? 1 : 0;

    slots.push(...locSlots);
    locations.push({
      id: locId,
      ...meta,
      availableSlots: locSlots.filter((s) => s.status === 'AVAILABLE').length,
      isActive: true,
      coveredFacility: meta.slug !== 'btm-layout-2nd',
      wheelChairAccessible: true,
      evChargingAvailable: isJayanagar || meta.slug.includes('ev') || locIdx % 2 === 0,
      completedReservations,
      verifiedFailures,
      successfulRecoveries,
      repeatedAvailabilityIncidents,
    });
  });

  const today = new Date().toISOString().slice(0, 10);
  const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  const jayanagarLoc = locations.find((l) => l.slug === 'jayanagar-4th-block') ?? locations[0];
  const jayanagarA12 = slots.find((s) => s.locationId === jayanagarLoc.id && s.slotCode === 'A12') ?? slots[0];
  const activeLoc = locations.find((l) => l.slug === 'koramangala-4th-block') ?? locations[0];
  const completedLoc = locations.find((l) => l.slug === 'indiranagar-100ft') ?? locations[1] ?? locations[0];
  const activeSlot = slots.find((s) => s.locationId === activeLoc.id && s.status === 'RESERVED') ?? slots.find((s) => s.locationId === activeLoc.id) ?? slots[0];
  const completedSlot = slots.find((s) => s.locationId === completedLoc.id) ?? slots[0];

  const bookings: BookingRecord[] = [
    {
      id: 100,
      bookingCode: 'BLR-DEMO-A12',
      userId: 1,
      locationId: jayanagarLoc.id,
      slotId: jayanagarA12.id,
      originalSlotId: jayanagarA12.id,
      vehicleNumber: 'KA03AB1234',
      vehicleType: 'FOUR_WHEELER',
      vehicleCategory: 'SEDAN',
      bookingDate: today,
      entryTime: '10:00',
      exitTime: '13:00',
      durationHours: 3,
      originalHourlyRateInr: 30,
      totalAmount: 90,
      compensationCreditInr: 0,
      refundCreditInr: 0,
      status: 'CONFIRMED',
      paymentStatus: 'PAID',
      createdAt: new Date().toISOString(),
      payment: {
        transactionId: 'UPI-JAY-9940A12',
        method: 'UPI',
        status: 'SUCCESS',
        maskedDetail: 'ravi***@okicici',
        amount: 90,
      },
      qrPass: {
        id: 100,
        bookingId: 100,
        qrToken: 'NP-QR-BLR-DEMO-A12-JAY',
        customerName: users[0].fullName,
        vehicleNumber: 'KA03AB1234',
        locationName: jayanagarLoc.nameEn,
        slotCode: 'A12',
        entryTime: `${today} 10:00`,
        exitTime: `${today} 13:00`,
        paymentStatus: 'PAID',
        isVerified: false,
      },
    },
    {
      id: 101,
      bookingCode: 'BLR-2026-8410',
      userId: 1,
      locationId: activeLoc.id,
      slotId: activeSlot.id,
      vehicleNumber: 'KA-01-MJ-4821',
      vehicleType: 'FOUR_WHEELER',
      bookingDate: today,
      entryTime: '10:00',
      exitTime: '13:00',
      durationHours: 3,
      totalAmount: 120,
      status: 'CONFIRMED',
      paymentStatus: 'PAID',
      createdAt: new Date().toISOString(),
      payment: {
        transactionId: 'UPI-BLR-9940182',
        method: 'UPI',
        status: 'SUCCESS',
        maskedDetail: 'ravi***@okicici',
        amount: 120,
      },
      qrPass: {
        id: 101,
        bookingId: 101,
        qrToken: 'NP-QR-BLR-2026-8410-K9A',
        customerName: users[0].fullName,
        vehicleNumber: 'KA-01-MJ-4821',
        locationName: activeLoc.nameEn,
        slotCode: activeSlot.slotCode,
        entryTime: `${today} 10:00`,
        exitTime: `${today} 13:00`,
        paymentStatus: 'PAID',
        isVerified: false,
      },
    },
    {
      id: 102,
      bookingCode: 'BLR-2026-8392',
      userId: 1,
      locationId: completedLoc.id,
      slotId: completedSlot.id,
      vehicleNumber: 'KA-05-HN-9014',
      vehicleType: 'TWO_WHEELER',
      bookingDate: yesterday,
      entryTime: '14:00',
      exitTime: '17:00',
      durationHours: 3,
      totalAmount: 60,
      status: 'COMPLETED',
      paymentStatus: 'PAID',
      createdAt: new Date(Date.now() - 86400000).toISOString(),
      payment: {
        transactionId: 'CARD-BLR-8821045',
        method: 'CARD',
        status: 'SUCCESS',
        maskedDetail: 'CARD **** 4821',
        amount: 60,
      },
      qrPass: {
        id: 102,
        bookingId: 102,
        qrToken: 'NP-QR-BLR-2026-8392-M2C',
        customerName: users[0].fullName,
        vehicleNumber: 'KA-05-HN-9014',
        locationName: completedLoc.nameEn,
        slotCode: completedSlot.slotCode,
        entryTime: `${yesterday} 14:00`,
        exitTime: `${yesterday} 17:00`,
        paymentStatus: 'PAID',
        isVerified: true,
        verifiedAt: new Date(Date.now() - 86400000).toISOString(),
      },
    },
  ];

  return {
    users,
    locations,
    slots,
    vehicles: [
      {
        id: 1,
        userId: 1,
        registrationNumber: 'KA-01-MJ-4821',
        vehicleType: 'FOUR_WHEELER',
        modelName: 'Tata Nexon EV',
      },
      {
        id: 2,
        userId: 1,
        registrationNumber: 'KA-05-HN-9014',
        vehicleType: 'TWO_WHEELER',
        modelName: 'Ather 450X',
      },
    ],
    bookings,
    rescueRequests: [],
    notifications: [
      {
        id: 1,
        userId: 1,
        titleKn: 'ಬುಕ್ಕಿಂಗ್ ದೃಢೀಕರಿಸಲಾಗಿದೆ',
        titleEn: 'Booking Confirmed',
        messageKn: `${activeLoc.nameKn} ನಲ್ಲಿ ಸ್ಲಾಟ್ ${activeSlot.slotCode} ಕಾಯ್ದಿರಿಸಲಾಗಿದೆ.`,
        messageEn: `Slot ${activeSlot.slotCode} reserved at ${activeLoc.nameEn}.`,
        isRead: false,
        createdAt: new Date().toISOString(),
      },
      {
        id: 2,
        userId: 1,
        titleKn: 'ಪಾವತಿ ಯಶಸ್ವಿಯಾಗಿದೆ',
        titleEn: 'Payment Successful',
        messageKn: '₹120 UPI ಪಾವತಿ ಸ್ವೀಕರಿಸಲಾಗಿದೆ (UPI-BLR-9940182).',
        messageEn: '₹120 UPI payment received (UPI-BLR-9940182).',
        isRead: true,
        createdAt: new Date().toISOString(),
      },
    ],
    sensorLogs: [
      {
        id: 1,
        sensorId: slots[0].sensorId,
        locationId: 1,
        slotId: slots[0].id,
        reportedStatus: slots[0].status,
        batteryPct: 97,
        recordedAt: new Date().toISOString(),
      },
    ],
    nextId: 500,
  };
}

function loadDb(): ParkingDatabase {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      return JSON.parse(raw) as ParkingDatabase;
    }
  } catch {
    // reset on parse error
  }
  const initial = createInitialDatabase();
  localStorage.setItem(STORAGE_KEY, JSON.stringify(initial));
  return initial;
}

function saveDb(db: ParkingDatabase): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
}

function syncLocationCounts(db: ParkingDatabase, locationId: number): void {
  const locSlots = db.slots.filter((s) => s.locationId === locationId);
  const loc = db.locations.find((l) => l.id === locationId);
  if (loc) {
    loc.totalSlots = locSlots.length;
    loc.availableSlots = locSlots.filter((s) => s.status === 'AVAILABLE').length;
  }
}

export function getCurrentUser(): UserProfile | null {
  const idStr = localStorage.getItem(SESSION_USER_KEY);
  if (!idStr) return null;
  const id = Number(idStr);
  const db = loadDb();
  const found = db.users.find((u) => u.id === id);
  if (!found) return null;
  const { password: _p, ...profile } = found;
  return profile;
}

export function logoutLocal(): void {
  localStorage.removeItem(SESSION_USER_KEY);
}

export function loginLocal(identifier: string, password: string): UserProfile {
  const clean = identifier.trim();
  const db = loadDb();
  const user = db.users.find(
    (u) => u.email.toLowerCase() === clean.toLowerCase() || u.mobile === clean
  );
  if (!user || user.password !== password) {
    throw new Error('Invalid email/mobile or password.');
  }
  localStorage.setItem(SESSION_USER_KEY, String(user.id));
  const { password: _p, ...profile } = user;
  return profile;
}

export function registerLocal(input: {
  fullName: string;
  email: string;
  mobile: string;
  password: string;
  preferredLanguage: Lang;
}): UserProfile {
  const db = loadDb();
  const email = input.email.trim().toLowerCase();
  const mobile = input.mobile.trim();
  if (db.users.some((u) => u.email.toLowerCase() === email || u.mobile === mobile)) {
    throw new Error('Account with this email or mobile already exists.');
  }
  const id = db.nextId++;
  const created: StoredUser = {
    id,
    uid: `local_${id}`,
    fullName: input.fullName.trim(),
    email,
    mobile,
    password: input.password,
    preferredLanguage: input.preferredLanguage,
    roleName: 'CUSTOMER',
  };
  db.users.push(created);
  saveDb(db);
  localStorage.setItem(SESSION_USER_KEY, String(id));
  const { password: _p, ...profile } = created;
  return profile;
}

export function resetPasswordLocal(identifier: string, newPassword?: string): { verified?: boolean; message: string } {
  const db = loadDb();
  const clean = identifier.trim();
  const user = db.users.find(
    (u) => u.email.toLowerCase() === clean.toLowerCase() || u.mobile === clean
  );
  if (!user) {
    throw new Error('No account found with that email or mobile number.');
  }
  if (newPassword && newPassword.length >= 6) {
    user.password = newPassword;
    saveDb(db);
    return { message: 'Password updated successfully. You can now log in.' };
  }
  return { verified: true, message: 'Account verified. Enter your new password below.' };
}

export function updatePreferredLanguageLocal(userId: number, language: Lang): void {
  const db = loadDb();
  const u = db.users.find((item) => item.id === userId);
  if (u) {
    u.preferredLanguage = language;
    saveDb(db);
  }
}

export function queryLocationsLocal(search = '', vehicleType: 'ALL' | 'TWO_WHEELER' | 'FOUR_WHEELER' = 'ALL'): ParkingLocationItem[] {
  const db = loadDb();
  const q = search.trim().toLowerCase();

  return db.locations
    .filter((l) => l.isActive)
    .filter((l) => {
      if (!q) return true;
      return (
        l.locality.toLowerCase().includes(q) ||
        l.nameEn.toLowerCase().includes(q) ||
        l.nameKn.toLowerCase().includes(q) ||
        l.landmark.toLowerCase().includes(q) ||
        l.addressEn.toLowerCase().includes(q)
      );
    })
    .map((loc) => {
      const locSlots = db.slots.filter((s) => s.locationId === loc.id);
      const twoWheelerAvailable = locSlots.filter(
        (s) => s.vehicleType === 'TWO_WHEELER' && s.status === 'AVAILABLE'
      ).length;
      const fourWheelerAvailable = locSlots.filter(
        (s) => s.vehicleType === 'FOUR_WHEELER' && s.status === 'AVAILABLE'
      ).length;
      return {
        ...loc,
        reliability: computeReliability(loc),
        stats: {
          available: locSlots.filter((s) => s.status === 'AVAILABLE').length,
          occupied: locSlots.filter((s) => s.status === 'OCCUPIED').length,
          reserved: locSlots.filter((s) => s.status === 'RESERVED').length,
          outOfService: locSlots.filter((s) => s.status === 'OUT_OF_SERVICE').length,
          twoWheelerAvailable,
          fourWheelerAvailable,
        },
      };
    })
    .filter((loc) => {
      if (vehicleType === 'TWO_WHEELER') return (loc.stats?.twoWheelerAvailable ?? 0) > 0;
      if (vehicleType === 'FOUR_WHEELER') return (loc.stats?.fourWheelerAvailable ?? 0) > 0;
      return true;
    })
    .sort((a, b) => a.distanceKm - b.distanceKm);
}

export interface SlotBookingMeta {
  hasActiveBooking: boolean;
  bookedByMe: boolean;
  bookingDate: string;
  entryTime: string;
  exitTime: string;
}

export function getLocationSlotsLocal(
  locationId: number,
  currentUserId?: number | null
): {
  location: ParkingLocationItem;
  slots: ParkingSlotItem[];
  slotMeta: Record<number, SlotBookingMeta>;
} {
  const db = loadDb();
  const location = db.locations.find((l) => l.id === locationId);
  if (!location) throw new Error('Location not found.');
  const slots = db.slots.filter((s) => s.locationId === locationId);

  const activeStatuses = new Set<BookingRecord['status']>([
    'CONFIRMED',
    'CHECKED_IN',
    'REALLOCATED',
    'RESCUE_PENDING',
  ]);
  const slotMeta: Record<number, SlotBookingMeta> = {};

  for (const b of db.bookings) {
    if (b.locationId === locationId && activeStatuses.has(b.status)) {
      slotMeta[b.slotId] = {
        hasActiveBooking: true,
        bookedByMe: currentUserId != null && b.userId === currentUserId,
        bookingDate: b.bookingDate,
        entryTime: b.entryTime,
        exitTime: b.exitTime,
      };
    }
  }

  // Ensure any slot with an active booking is always represented as RESERVED/OCCUPIED
  const syncedSlots = slots.map((s) => {
    if (slotMeta[s.id]?.hasActiveBooking && s.status === 'AVAILABLE') {
      return { ...s, status: 'RESERVED' as const };
    }
    return s;
  });

  return { location, slots: syncedSlots, slotMeta };
}

export async function createBookingLocal(input: {
  user: UserProfile;
  locationId: number;
  slotId: number | null;
  vehicleNumber: string;
  vehicleType: 'TWO_WHEELER' | 'FOUR_WHEELER';
  vehicleCategory?: VehicleCategory;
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
    throw new Error('Invalid Indian vehicle registration format (e.g. KA03AB1234 or KA-01-MJ-4821).');
  }

  const db = loadDb();
  const loc = db.locations.find((l) => l.id === input.locationId);
  if (!loc) throw new Error('Parking location not found.');

  const requestedCategory: VehicleCategory =
    input.vehicleCategory ?? (input.vehicleType === 'TWO_WHEELER' ? 'TWO_WHEELER' : 'SEDAN');

  const slot = input.slotId
    ? db.slots.find((s) => s.id === input.slotId && s.locationId === loc.id)
    : db.slots.find(
        (s) =>
          s.locationId === loc.id &&
          s.status === 'AVAILABLE' &&
          canSlotFitCategory(s.vehicleCategory ?? (s.vehicleType === 'TWO_WHEELER' ? 'TWO_WHEELER' : 'SEDAN'), requestedCategory)
      );

  const hasActiveConflict =
    slot &&
    db.bookings.some(
      (b) =>
        b.slotId === slot.id &&
        (b.status === 'CONFIRMED' ||
          b.status === 'CHECKED_IN' ||
          b.status === 'REALLOCATED' ||
          b.status === 'RESCUE_PENDING')
    );

  if (!slot || slot.status !== 'AVAILABLE' || hasActiveConflict) {
    throw new Error('This slot is already booked or occupied by another account. Please pick a green available bay.');
  }

  const slotCat = slot.vehicleCategory ?? (slot.vehicleType === 'TWO_WHEELER' ? 'TWO_WHEELER' : 'SEDAN');
  if (!canSlotFitCategory(slotCat, requestedCategory)) {
    throw new Error(`Slot ${slot.slotCode} (${slotCat}) cannot accommodate ${requestedCategory}.`);
  }

  let maskedDetail = 'Pay at Entry Gate (Cash)';
  if (input.paymentMethod === 'UPI') {
    const [handle, bank] = (input.paymentDetail || 'commuter@okicici').split('@');
    maskedDetail = `${(handle || 'user').slice(0, 3)}***@${bank || 'upi'}`;
  } else if (input.paymentMethod === 'CARD') {
    const digits = (input.paymentDetail || '4821').replace(/\D/g, '');
    maskedDetail = `CARD **** ${digits.slice(-4).padStart(4, '0')}`;
  }

  const rate = slot.hourlyRateInr ?? (input.vehicleType === 'TWO_WHEELER' ? loc.twoWheelerRate : loc.fourWheelerRate);
  const totalAmount = rate * Math.max(1, Math.min(24, Math.round(input.durationHours)));
  const bookingId = db.nextId++;
  const bookingCode = `BLR-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
  const qrToken = `NP-QR-${bookingCode}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
  const transactionId = `${input.paymentMethod}-BLR-${Math.floor(1000000 + Math.random() * 9000000)}`;
  const paymentStatus = input.paymentMethod === 'CASH' ? 'PENDING' : 'PAID';

  slot.status = 'RESERVED';
  slot.updatedAt = new Date().toISOString();

  const payment = {
    transactionId,
    method: input.paymentMethod,
    status: input.paymentMethod === 'CASH' ? 'PENDING' : 'SUCCESS',
    maskedDetail,
    amount: totalAmount,
  };

  const qrPass: QrPassItem = {
    id: bookingId,
    bookingId,
    qrToken,
    customerName: input.user.fullName,
    vehicleNumber: cleanReg,
    locationName: loc.nameEn,
    slotCode: slot.slotCode,
    entryTime: `${input.bookingDate} ${input.entryTime}`,
    exitTime: `${input.bookingDate} ${input.exitTime}`,
    paymentStatus,
    isVerified: false,
  };

  const booking: BookingRecord = {
    id: bookingId,
    bookingCode,
    userId: input.user.id,
    locationId: loc.id,
    slotId: slot.id,
    originalSlotId: slot.id,
    vehicleNumber: cleanReg,
    vehicleType: input.vehicleType,
    vehicleCategory: requestedCategory,
    bookingDate: input.bookingDate,
    entryTime: input.entryTime,
    exitTime: input.exitTime,
    durationHours: input.durationHours,
    originalHourlyRateInr: rate,
    totalAmount,
    compensationCreditInr: 0,
    refundCreditInr: 0,
    status: 'CONFIRMED',
    paymentStatus,
    createdAt: new Date().toISOString(),
    payment,
    qrPass,
  };

  db.bookings.unshift(booking);
  db.notifications.unshift({
    id: db.nextId++,
    userId: input.user.id,
    titleKn: 'ಪಾರ್ಕಿಂಗ್ ಸ್ಲಾಟ್ ಕಾಯ್ದಿರಿಸಲಾಗಿದೆ',
    titleEn: 'Parking Slot Reserved',
    messageKn: `${loc.nameKn} (${slot.slotCode}) - ಬುಕ್ಕಿಂಗ್ ID: ${bookingCode}`,
    messageEn: `${loc.nameEn} (${slot.slotCode}) - Booking ID: ${bookingCode}`,
    isRead: false,
    createdAt: new Date().toISOString(),
  });

  syncLocationCounts(db, loc.id);
  saveDb(db);

  const qrDataUrl = await QRCode.toDataURL(
    JSON.stringify({
      token: qrPass.qrToken,
      bookingCode: booking.bookingCode,
      vehicle: booking.vehicleNumber,
      slot: slot.slotCode,
    }),
    { width: 240, margin: 1 }
  );

  return {
    booking,
    qrDataUrl,
    slotCode: slot.slotCode,
    payment,
  };
}

export async function getCustomerDashboardLocal(userId: number): Promise<{
  bookings: BookingRecord[];
  stats: { totalBookings: number; activeBookings: number; totalSpent: number; savedVehicles: number };
  vehicles: StoredVehicle[];
  notifications: StoredNotification[];
}> {
  const db = loadDb();
  const userBookings = db.bookings.filter((b) => b.userId === userId);

  const enriched = await Promise.all(
    userBookings.map(async (b) => {
      const location = db.locations.find((l) => l.id === b.locationId) ?? null;
      const slot = db.slots.find((s) => s.id === b.slotId) ?? null;
      const qrDataUrl = b.qrPass
        ? await QRCode.toDataURL(
            JSON.stringify({
              token: b.qrPass.qrToken,
              bookingCode: b.bookingCode,
              vehicle: b.vehicleNumber,
              slot: b.qrPass.slotCode,
            }),
            { width: 220, margin: 1 }
          )
        : null;
      return {
        ...b,
        location,
        slot,
        qrDataUrl,
      };
    })
  );

  const userVehicles = db.vehicles.filter((v) => v.userId === userId);
  const userNotifs = db.notifications.filter((n) => n.userId === userId);

  return {
    bookings: enriched,
    stats: {
      totalBookings: userBookings.length,
      activeBookings: userBookings.filter(
        (b) => b.status === 'CONFIRMED' || b.status === 'CHECKED_IN'
      ).length,
      totalSpent: userBookings
        .filter((b) => b.status !== 'CANCELLED')
        .reduce((acc, b) => acc + b.totalAmount, 0),
      savedVehicles: userVehicles.length,
    },
    vehicles: userVehicles,
    notifications: userNotifs,
  };
}

export function cancelBookingLocal(userId: number, bookingId: number): void {
  const db = loadDb();
  const b = db.bookings.find((item) => item.id === bookingId && item.userId === userId);
  if (!b) throw new Error('Booking not found.');
  if (b.status === 'CANCELLED' || b.status === 'COMPLETED') {
    throw new Error('Completed or cancelled bookings cannot be cancelled.');
  }

  b.status = 'CANCELLED';
  b.paymentStatus = 'REFUNDED';
  if (b.payment) b.payment.status = 'REFUNDED';

  const slot = db.slots.find((s) => s.id === b.slotId);
  if (slot) {
    slot.status = 'AVAILABLE';
    slot.updatedAt = new Date().toISOString();
  }

  db.notifications.unshift({
    id: db.nextId++,
    userId,
    titleKn: 'ಬುಕ್ಕಿಂಗ್ ರದ್ದುಗೊಳಿಸಲಾಗಿದೆ',
    titleEn: 'Booking Cancelled',
    messageKn: `ಬುಕ್ಕಿಂಗ್ ${b.bookingCode} ರದ್ದುಗೊಳಿಸಲಾಗಿದೆ. ಮರುಪಾವತಿ ಪ್ರಕ್ರಿಯೆ ಆರಂಭವಾಗಿದೆ.`,
    messageEn: `Booking ${b.bookingCode} cancelled. Refund initiated.`,
    isRead: false,
    createdAt: new Date().toISOString(),
  });

  syncLocationCounts(db, b.locationId);
  saveDb(db);
}

export function addVehicleLocal(
  userId: number,
  registrationNumber: string,
  vehicleType: 'TWO_WHEELER' | 'FOUR_WHEELER',
  modelName: string
): void {
  const db = loadDb();
  db.vehicles.push({
    id: db.nextId++,
    userId,
    registrationNumber: registrationNumber.trim().toUpperCase(),
    vehicleType,
    modelName: modelName.trim() || 'Bengaluru Commute',
  });
  saveDb(db);
}

export function getOperatorDashboardLocal(locationId?: number) {
  const db = loadDb();
  const allLocations = db.locations.filter((l) => l.isActive);
  const location = (locationId ? allLocations.find((l) => l.id === locationId) : null) ?? allLocations[0];
  const slots = db.slots.filter((s) => s.locationId === location.id);
  const bookings = db.bookings
    .filter((b) => b.locationId === location.id)
    .map((b) => ({
      ...b,
      slotCode: slots.find((s) => s.id === b.slotId)?.slotCode ?? '-',
    }));

  return { location, allLocations, slots, bookings };
}

export function verifyQrLocal(codeInput: string): { qrPass: QrPassItem; booking: BookingRecord } {
  const db = loadDb();
  let token = codeInput.trim();
  try {
    const parsed = JSON.parse(token) as { token?: string; bookingCode?: string };
    if (parsed.token) token = parsed.token;
    else if (parsed.bookingCode) token = parsed.bookingCode;
  } catch {
    // plain token or booking code
  }

  const booking = db.bookings.find(
    (b) =>
      b.bookingCode.toUpperCase() === token.toUpperCase() ||
      b.qrPass?.qrToken.toUpperCase() === token.toUpperCase()
  );
  if (!booking || !booking.qrPass) {
    throw new Error('Invalid QR Pass or Booking ID.');
  }

  booking.qrPass.isVerified = true;
  booking.qrPass.verifiedAt = new Date().toISOString();
  saveDb(db);
  return { qrPass: booking.qrPass, booking };
}

export function recordGateEntryLocal(bookingId: number): void {
  const db = loadDb();
  const b = db.bookings.find((item) => item.id === bookingId);
  if (!b) throw new Error('Booking not found.');
  b.status = 'CHECKED_IN';
  if (b.qrPass) {
    b.qrPass.isVerified = true;
    b.qrPass.verifiedAt = new Date().toISOString();
  }
  const slot = db.slots.find((s) => s.id === b.slotId);
  if (slot) {
    slot.status = 'OCCUPIED';
    slot.updatedAt = new Date().toISOString();
  }
  syncLocationCounts(db, b.locationId);
  saveDb(db);
}

export function recordGateExitLocal(bookingId: number): void {
  const db = loadDb();
  const b = db.bookings.find((item) => item.id === bookingId);
  if (!b) throw new Error('Booking not found.');
  b.status = 'COMPLETED';
  b.paymentStatus = 'PAID';
  if (b.payment) b.payment.status = 'SUCCESS';
  const slot = db.slots.find((s) => s.id === b.slotId);
  if (slot) {
    slot.status = 'AVAILABLE';
    slot.updatedAt = new Date().toISOString();
  }
  syncLocationCounts(db, b.locationId);
  saveDb(db);
}

export function toggleSlotStatusLocal(
  slotId: number,
  nextStatus: ParkingSlotItem['status']
): void {
  const db = loadDb();
  const slot = db.slots.find((s) => s.id === slotId);
  if (!slot) throw new Error('Slot not found.');
  slot.status = nextStatus;
  slot.updatedAt = new Date().toISOString();
  syncLocationCounts(db, slot.locationId);
  saveDb(db);
}

export function simulateSensorLocal(
  sensorId: string,
  locationId: number,
  status: 'AVAILABLE' | 'OCCUPIED' | 'OUT_OF_SERVICE'
): { sensorId: string; slotCode: string; newStatus: string } {
  const db = loadDb();
  const slot = db.slots.find((s) => s.sensorId === sensorId && s.locationId === locationId);
  if (!slot) throw new Error('Sensor ID not found.');
  if (slot.status !== 'RESERVED' || status === 'OCCUPIED') {
    slot.status = status;
    slot.updatedAt = new Date().toISOString();
  }
  db.sensorLogs.unshift({
    id: db.nextId++,
    sensorId,
    locationId,
    slotId: slot.id,
    reportedStatus: status,
    batteryPct: 95,
    recordedAt: new Date().toISOString(),
  });
  syncLocationCounts(db, locationId);
  saveDb(db);
  return { sensorId, slotCode: slot.slotCode, newStatus: status };
}

export function getAdminOverviewLocal() {
  const db = loadDb();
  const activeLocs = db.locations.filter((l) => l.isActive);
  const totalRevenue = db.bookings
    .filter((b) => b.status !== 'CANCELLED')
    .reduce((acc, b) => acc + b.totalAmount, 0);

  return {
    metrics: {
      totalCustomers: db.users.filter((u) => u.roleName === 'CUSTOMER').length,
      totalLocations: activeLocs.length,
      totalSlots: db.slots.length,
      availableSlots: db.slots.filter((s) => s.status === 'AVAILABLE').length,
      occupiedSlots: db.slots.filter((s) => s.status === 'OCCUPIED').length,
      reservedSlots: db.slots.filter((s) => s.status === 'RESERVED').length,
      activeReservations: db.bookings.filter(
        (b) => b.status === 'CONFIRMED' || b.status === 'CHECKED_IN'
      ).length,
      totalRevenue,
    },
    revenueByLocality: activeLocs.slice(0, 8).map((loc) => {
      const locRev = db.bookings
        .filter((b) => b.locationId === loc.id && b.status !== 'CANCELLED')
        .reduce((acc, b) => acc + b.totalAmount, 0);
      return {
        locality: loc.locality,
        revenue: locRev + Math.round((loc.totalSlots - loc.availableSlots) * loc.fourWheelerRate * 1.4),
        occupancyPct: Math.round(((loc.totalSlots - loc.availableSlots) / Math.max(1, loc.totalSlots)) * 100),
      };
    }),
    reports: {
      daily: [4200, 5100, 4850, 6200, 7400, 8150, 6900],
      weekly: [31400, 34200, 38900, 42800],
      monthly: [128000, 141500, 152400, 168900, 174200, 189400],
    },
    locations: activeLocs,
    customers: db.users.filter((u) => u.roleName === 'CUSTOMER'),
    bookings: db.bookings.slice(0, 30).map((b) => ({
      id: b.id,
      bookingCode: b.bookingCode,
      customerName: db.users.find((u) => u.id === b.userId)?.fullName ?? 'Guest',
      locationName: db.locations.find((l) => l.id === b.locationId)?.nameEn ?? '-',
      vehicleNumber: b.vehicleNumber,
      totalAmount: b.totalAmount,
      status: b.status,
      paymentStatus: b.paymentStatus,
    })),
  };
}

export function addLocationLocal(input: {
  nameEn: string;
  nameKn: string;
  locality: string;
  addressEn: string;
  twoWheelerRate: number;
  fourWheelerRate: number;
  totalSlots: number;
}): void {
  const db = loadDb();
  const id = db.nextId++;
  const countSlots = Math.min(32, Math.max(4, input.totalSlots || 12));
  const loc: ParkingLocationItem = {
    id,
    slug: `${input.locality.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${id}`,
    nameEn: input.nameEn,
    nameKn: input.nameKn || input.nameEn,
    locality: input.locality,
    addressEn: input.addressEn,
    addressKn: input.addressEn,
    landmark: input.locality,
    latitude: 12.95 + (Math.random() - 0.5) * 0.08,
    longitude: 77.6 + (Math.random() - 0.5) * 0.08,
    totalSlots: countSlots,
    availableSlots: countSlots,
    twoWheelerRate: input.twoWheelerRate || 20,
    fourWheelerRate: input.fourWheelerRate || 40,
    parkingType: 'MULTI_LEVEL',
    operatingHours: '24 Hours',
    distanceKm: 2.5,
    imageUrl: '/src/assets/images/hero_bengaluru_parking_1796990750141.jpg',
    isActive: true,
  };
  db.locations.push(loc);

  for (let i = 1; i <= countSlots; i++) {
    const isTW = i <= Math.floor(countSlots / 2);
    db.slots.push({
      id: db.nextId++,
      locationId: id,
      slotCode: `${isTW ? 'TW' : 'FW'}-${String(i).padStart(2, '0')}`,
      floor: isTW ? 'G-Level' : 'B1-Level',
      vehicleType: isTW ? 'TWO_WHEELER' : 'FOUR_WHEELER',
      status: 'AVAILABLE',
      sensorId: `ESP32-${id}-${String(i).padStart(2, '0')}`,
      updatedAt: new Date().toISOString(),
    });
  }
  saveDb(db);
}

export function updateLocationRateLocal(id: number, delta: number): void {
  const db = loadDb();
  const loc = db.locations.find((l) => l.id === id);
  if (!loc) return;
  loc.twoWheelerRate = Math.max(10, loc.twoWheelerRate + delta);
  loc.fourWheelerRate = Math.max(20, loc.fourWheelerRate + delta * 2);
  saveDb(db);
}

export function deactivateLocationLocal(id: number): void {
  const db = loadDb();
  const loc = db.locations.find((l) => l.id === id);
  if (loc) {
    loc.isActive = false;
    saveDb(db);
  }
}

export function getSmartInsightsLocal() {
  const db = loadDb();
  const active = db.locations.filter((l) => l.isActive);
  return {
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
      { corridor: 'Jayanagar 4th Block & BDA Complex', currentLoadPct: 74, predictedNext2HrPct: 86, trend: 'RISING' },
      { corridor: 'Koramangala & BTM Layout', currentLoadPct: 79, predictedNext2HrPct: 90, trend: 'PEAK' },
      { corridor: 'Indiranagar 100ft & Metro', currentLoadPct: 64, predictedNext2HrPct: 75, trend: 'MODERATE' },
      { corridor: 'Whitefield ITPL & Electronic City', currentLoadPct: 59, predictedNext2HrPct: 52, trend: 'EASING' },
    ],
    recommendedHubs: [...active].sort((a, b) => b.availableSlots - a.availableSlots).slice(0, 4),
  };
}

export function askLocalParkingAssistant(query: string, uiLang: Lang): string {
  const db = loadDb();
  const active = db.locations.filter((l) => l.isActive);
  const q = query.trim().toLowerCase();
  const hasKannadaScript = /[\u0C80-\u0CFF]/.test(query);
  const replyKn = hasKannadaScript || (uiLang === 'kn' && !/[a-zA-Z]{4,}/.test(query));

  // Match locality if mentioned
  const matched = active.filter(
    (l) =>
      q.includes(l.locality.toLowerCase()) ||
      q.includes(l.nameEn.toLowerCase()) ||
      (q.includes('ಜಯನಗರ') && l.locality === 'Jayanagar') ||
      (q.includes('ಕೋರಮಂಗಲ') && l.locality === 'Koramangala') ||
      (q.includes('ಇಂದಿರಾನಗರ') && l.locality === 'Indiranagar') ||
      (q.includes('ವೈಟ್‌ಫೀಲ್ಡ್') && l.locality === 'Whitefield') ||
      (q.includes('ಎಲೆಕ್ಟ್ರಾನಿಕ್') && l.locality === 'Electronic City') ||
      (q.includes('ಬಿಟಿಎಂ') && l.locality === 'BTM Layout')
  );

  if (q.includes('fee') || q.includes('price') || q.includes('rate') || q.includes('ದರ') || q.includes('ಶುಲ್ಕ')) {
    if (replyKn) {
      return 'ಬೆಂಗಳೂರಿನ ಪ್ರಾಯೋಗಿಕ ಪಾರ್ಕಿಂಗ್ ದರಗಳು:\n• ದ್ವಿಚಕ್ರ ವಾಹನ (2W): ಗಂಟೆಗೆ ₹15 – ₹30 (ಹೆಚ್ಚಿನ ಹಬ್‌ಗಳಲ್ಲಿ ₹20)\n• ನಾಲ್ಕು ಚಕ್ರ ವಾಹನ (4W): ಗಂಟೆಗೆ ₹30 – ₹60 (ಹೆಚ್ಚಿನ ಹಬ್‌ಗಳಲ್ಲಿ ₹40)\n(ಇವು ಪ್ರಾಯೋಗಿಕ ದರಗಳಾಗಿವೆ, ಅಧಿಕೃತ BBMP ದರಗಳಲ್ಲ).';
    }
    return 'Bengaluru Demonstration Parking Rates:\n• Two-Wheeler (2W): ₹15 – ₹30/hr (₹20/hr at most hubs)\n• Four-Wheeler (4W): ₹30 – ₹60/hr (₹40/hr at most hubs)\n(Sample demonstration rates, not official BBMP tariffs).';
  }

  const list = (matched.length > 0 ? matched : [...active].sort((a, b) => b.availableSlots - a.availableSlots).slice(0, 4));

  if (replyKn) {
    const lines = list
      .map((l) => `• ${l.nameKn}: ${l.availableSlots}/${l.totalSlots} ಸ್ಥಳಗಳು ಲಭ್ಯ · 2W ₹${l.twoWheelerRate} / 4W ₹${l.fourWheelerRate}`)
      .join('\n');
    return `ಲಭ್ಯವಿರುವ ಪ್ರಮುಖ ಬೆಂಗಳೂರು ಪಾರ್ಕಿಂಗ್ ಹಬ್‌ಗಳು:\n${lines}`;
  }

  const lines = list
    .map((l) => `• ${l.nameEn}: ${l.availableSlots}/${l.totalSlots} slots free · 2W ₹${l.twoWheelerRate}/hr, 4W ₹${l.fourWheelerRate}/hr`)
    .join('\n');
  return `Here are available Bengaluru parking hubs:\n${lines}`;
}

/* =========================================================================
 * PARKRESCUE & PARKING RELIABILITY INDEX (Frontend Demo Mode Engine)
 * Mirrors the Java Spring Boot algorithms in /backend for preview testing
 * when no local Java server is running on VITE_JAVA_API_URL.
 * ========================================================================= */

function computeReliability(loc: ParkingLocationItem): ReliabilityReport {
  const completed = Math.max(0, loc.completedReservations ?? 0);
  const failures = Math.max(0, loc.verifiedFailures ?? 0);
  const recoveries = Math.min(failures, Math.max(0, loc.successfulRecoveries ?? 0));
  const repeated = Math.max(0, loc.repeatedAvailabilityIncidents ?? 0);
  const totalObserved = completed + failures;

  if (totalObserved < MIN_RELIABILITY_HISTORY) {
    return {
      facilityId: loc.id,
      facilityNameEn: loc.nameEn,
      facilityNameKn: loc.nameKn,
      locality: loc.locality,
      completedReservations: completed,
      verifiedFailures: failures,
      successfulRecoveries: recoveries,
      repeatedAvailabilityIncidents: repeated,
      score: null,
      label: 'Insufficient data',
      formulaExplanation: `Requires at least ${MIN_RELIABILITY_HISTORY} recorded reservations/incidents (currently ${totalObserved}).`,
    };
  }

  const fulfilmentRatio = completed / totalObserved;
  const baseScore = fulfilmentRatio * 80;
  const recoveryRate = failures === 0 ? 1 : recoveries / failures;
  const recoveryBonus = recoveryRate * 20;
  const repeatedPenalty = Math.min(25, repeated * 5);
  const finalScore = Math.round(Math.max(0, Math.min(100, baseScore + recoveryBonus - repeatedPenalty)));

  const label =
    finalScore >= 85 ? 'High Reliability' : finalScore >= 65 ? 'Moderate Reliability' : 'Needs Attention';

  return {
    facilityId: loc.id,
    facilityNameEn: loc.nameEn,
    facilityNameKn: loc.nameKn,
    locality: loc.locality,
    completedReservations: completed,
    verifiedFailures: failures,
    successfulRecoveries: recoveries,
    repeatedAvailabilityIncidents: repeated,
    score: finalScore,
    label,
    formulaExplanation: `Fulfilment ${Math.round(fulfilmentRatio * 100)}% (${baseScore.toFixed(1)}/80) + Recovery ${Math.round(recoveryRate * 100)}% (${recoveryBonus.toFixed(1)}/20) - Repeated penalty (${repeatedPenalty}) = ${finalScore}/100`,
  };
}

export function getAllReliabilityReportsLocal(): ReliabilityReport[] {
  const db = loadDb();
  return db.locations
    .filter((l) => l.isActive)
    .map((l) => computeReliability(l))
    .sort((a, b) => (b.score ?? -1) - (a.score ?? -1));
}

export function getRescueRequestsLocal(): RescueRequestItem[] {
  const db = loadDb();
  if (!db.rescueRequests) db.rescueRequests = [];
  return [...db.rescueRequests].sort(
    (a, b) => new Date(b.reportedAtIst).getTime() - new Date(a.reportedAtIst).getTime()
  );
}

export function getRescueStatsLocal() {
  const db = loadDb();
  const list = db.rescueRequests ?? [];
  return {
    activeRequests: list.filter((r) => r.status === 'PENDING_VERIFICATION' || r.status === 'VERIFIED').length,
    pendingVerification: list.filter((r) => r.status === 'PENDING_VERIFICATION').length,
    successfulReallocations: list.filter((r) => r.status === 'TRANSFERRED').length,
    failedAttempts: list.filter((r) => r.status === 'NO_ALTERNATIVES' || r.status === 'FAILED' || r.status === 'REJECTED').length,
    availableReplacementSlots: db.slots.filter((s) => s.status === 'AVAILABLE').length,
  };
}

export function reportRescueFailureLocal(input: {
  bookingId: number;
  reason: RescueReason;
  customerNotes: string;
  confirmedByCustomer: boolean;
  preferAccessible: boolean;
  preferCovered: boolean;
}): RescueRequestItem {
  if (!input.confirmedByCustomer) {
    throw new Error('Please confirm that your reserved parking slot is unavailable.');
  }
  const db = loadDb();
  if (!db.rescueRequests) db.rescueRequests = [];
  const booking = db.bookings.find((b) => b.id === input.bookingId);
  if (!booking) throw new Error('Booking not found.');
  if (booking.status === 'CANCELLED' || booking.status === 'COMPLETED') {
    throw new Error('Only active bookings can be reported via ParkRescue.');
  }
  const duplicate = db.rescueRequests.some(
    (r) =>
      r.bookingId === booking.id &&
      (r.status === 'PENDING_VERIFICATION' || r.status === 'VERIFIED')
  );
  if (duplicate) {
    throw new Error(`An active ParkRescue request already exists for ${booking.bookingCode}.`);
  }

  const slot = db.slots.find((s) => s.id === booking.slotId);
  const loc = db.locations.find((l) => l.id === booking.locationId);
  const user = db.users.find((u) => u.id === booking.userId);
  if (!slot || !loc) throw new Error('Original booking facility or slot missing.');

  // Do NOT auto-disable the slot upon customer report — stays RESERVED until verified
  booking.status = 'RESCUE_PENDING';

  const req: RescueRequestItem = {
    id: db.nextId++,
    rescueCode: `RSC-${Math.floor(100000 + Math.random() * 899999)}`,
    bookingId: booking.id,
    bookingCode: booking.bookingCode,
    customerName: user?.fullName ?? 'Ravi Kumar',
    vehicleNumber: booking.vehicleNumber,
    vehicleCategory: booking.vehicleCategory ?? (booking.vehicleType === 'TWO_WHEELER' ? 'TWO_WHEELER' : 'SEDAN'),
    bookingStatus: booking.status,
    facilityId: loc.id,
    facilityNameEn: loc.nameEn,
    facilityNameKn: loc.nameKn,
    locality: loc.locality,
    originalSlotId: slot.id,
    originalSlotCode: slot.slotCode,
    originalHourlyRateInr: booking.originalHourlyRateInr ?? slot.hourlyRateInr ?? loc.fourWheelerRate,
    durationHours: booking.durationHours,
    replacementSlotId: null,
    replacementSlotCode: null,
    replacementHourlyRateInr: null,
    reason: input.reason,
    reasonLabel: RESCUE_REASON_LABELS[input.reason].en,
    customerNotes: input.customerNotes.trim(),
    status: 'PENDING_VERIFICATION',
    verifiedByAdmin: false,
    simulationVerified: false,
    verifiedBy: null,
    resolutionMessage: 'Incident recorded and awaiting verification (slot remains reserved pending check).',
    priceDifferenceInr: 0,
    compensationCreditInr: 0,
    refundCreditInr: 0,
    preferAccessible: input.preferAccessible,
    preferCovered: input.preferCovered,
    reportedAtIst: new Date().toISOString(),
    verifiedAtIst: null,
    resolvedAtIst: null,
  };

  db.rescueRequests.unshift(req);
  saveDb(db);
  return req;
}

function haversineMeters(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371000;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

export function getRescueAlternativesLocal(rescueId: number): RescueAlternative[] {
  const db = loadDb();
  const req = (db.rescueRequests ?? []).find((r) => r.id === rescueId);
  if (!req) return [];
  const origSlot = db.slots.find((s) => s.id === req.originalSlotId);
  const origLoc = db.locations.find((l) => l.id === req.facilityId);
  if (!origSlot || !origLoc) return [];

  const origRate = req.originalHourlyRateInr;
  const duration = req.durationHours;
  const results: RescueAlternative[] = [];

  for (const candidate of db.slots) {
    if (candidate.id === origSlot.id) continue;
    if (candidate.status !== 'AVAILABLE') continue;
    const loc = db.locations.find((l) => l.id === candidate.locationId);
    if (!loc || !loc.isActive) continue;

    const candCat: VehicleCategory =
      candidate.vehicleCategory ?? (candidate.vehicleType === 'TWO_WHEELER' ? 'TWO_WHEELER' : 'SEDAN');
    if (!canSlotFitCategory(candCat, req.vehicleCategory)) continue;
    if ((candidate.maxDurationHours ?? 24) < duration) continue;

    const dist =
      loc.id === origLoc.id
        ? candidate.distanceFromHubMeters ?? 150
        : haversineMeters(origLoc.latitude, origLoc.longitude, loc.latitude, loc.longitude);

    const rate = candidate.hourlyRateInr ?? (candidate.vehicleType === 'TWO_WHEELER' ? loc.twoWheelerRate : loc.fourWheelerRate);
    const distScore = dist <= 120 ? 30 : dist <= 300 ? 26 : dist <= 500 ? 20 : dist <= 1500 ? 12 : 5;

    const priceDiff = (rate - origRate) * duration;
    const compensationCredit = Math.max(0, priceDiff);
    const refundCredit = priceDiff < 0 ? Math.abs(priceDiff) : 0;
    const priceScore =
      rate < origRate
        ? 25
        : rate === origRate
          ? 23
          : Math.round(25 * (0.75 - Math.min(1, (rate - origRate) / 30) * 0.5));

    const availScore = 20;
    const rel = computeReliability(loc);
    const relScore = rel.score === null ? 8 : Math.round((rel.score / 100) * 15);
    const accessScore =
      (candidate.accessibleBay || !req.preferAccessible ? 5 : 0) +
      (candidate.coveredBay || !req.preferCovered ? 5 : 0);

    const totalScore = Math.min(100, distScore + priceScore + availScore + relScore + accessScore);

    results.push({
      slotId: candidate.id,
      slotCode: candidate.slotCode,
      facilityId: loc.id,
      facilityNameEn: loc.nameEn,
      facilityNameKn: loc.nameKn,
      locality: loc.locality,
      floor: candidate.floor,
      vehicleCategory: candCat,
      distanceMeters: dist,
      hourlyRateInr: rate,
      originalHourlyRateInr: origRate,
      durationHours: duration,
      priceDifferenceInr: priceDiff,
      compensationCreditInr: compensationCredit,
      refundCreditInr: refundCredit,
      customerPayableDeltaInr: 0,
      accessibleBay: Boolean(candidate.accessibleBay),
      evCharger: Boolean(candidate.evCharger),
      coveredBay: Boolean(candidate.coveredBay),
      facilityReliabilityScore: rel.score,
      facilityReliabilityLabel: rel.label,
      totalScore,
      distanceScore: distScore,
      priceScore,
      availabilityScore: availScore,
      reliabilityScore: relScore,
      accessibilityScore: accessScore,
      explanation: `Distance ${dist}m (${distScore}/30) · Rate ₹${rate}/hr vs ₹${origRate}/hr (${priceScore}/25) · Verified Open (${availScore}/20) · Reliability ${rel.score === null ? 'N/A' : `${rel.score}/100`} (${relScore}/15) · Access/Cover (${accessScore}/10)`,
    });
  }

  return results.sort(
    (a, b) =>
      b.totalScore - a.totalScore ||
      a.hourlyRateInr - b.hourlyRateInr ||
      a.distanceMeters - b.distanceMeters
  );
}

export function verifyRescueRequestLocal(
  rescueId: number,
  approved: boolean,
  simulationMode: boolean,
  note = ''
): RescueRequestItem {
  const db = loadDb();
  const req = (db.rescueRequests ?? []).find((r) => r.id === rescueId);
  if (!req) throw new Error('ParkRescue request not found.');
  if (req.status !== 'PENDING_VERIFICATION') {
    throw new Error('Only pending rescue requests can be verified.');
  }

  req.verifiedAtIst = new Date().toISOString();
  req.simulationVerified = simulationMode;
  req.verifiedByAdmin = !simulationMode;
  req.verifiedBy = simulationMode ? 'DEMO_SIMULATION_MODE' : 'DEMO_ADMIN_ROLE';

  const booking = db.bookings.find((b) => b.id === req.bookingId);
  if (!approved) {
    req.status = 'REJECTED';
    req.resolvedAtIst = new Date().toISOString();
    req.resolutionMessage = note || 'Report marked unverified / rejected after inspection.';
    if (booking) {
      booking.status = 'CONFIRMED';
      req.bookingStatus = booking.status;
    }
    saveDb(db);
    return req;
  }

  const origSlot = db.slots.find((s) => s.id === req.originalSlotId);
  const origLoc = db.locations.find((l) => l.id === req.facilityId);
  if (origSlot) origSlot.status = 'UNAVAILABLE_PENDING_CHECK';
  if (origLoc) {
    origLoc.verifiedFailures = (origLoc.verifiedFailures ?? 0) + 1;
    if (origLoc.verifiedFailures >= 2) {
      origLoc.repeatedAvailabilityIncidents = (origLoc.repeatedAvailabilityIncidents ?? 0) + 1;
    }
  }

  req.status = 'VERIFIED';
  saveDb(db);

  const alts = getRescueAlternativesLocal(req.id);
  const dbAfter = loadDb();
  const updatedReq = dbAfter.rescueRequests.find((r) => r.id === req.id)!;
  if (alts.length === 0) {
    updatedReq.status = 'NO_ALTERNATIVES';
    updatedReq.resolvedAtIst = new Date().toISOString();
    updatedReq.resolutionMessage = 'No compatible replacement slots are currently available.';
  } else {
    updatedReq.resolutionMessage = `${alts.length} eligible replacement slot(s) ranked for reallocation.`;
  }
  saveDb(dbAfter);
  return updatedReq;
}

export function transferRescueBookingLocal(
  rescueId: number,
  replacementSlotId: number
): { message: string; rescue: RescueRequestItem } {
  const db = loadDb();
  const req = (db.rescueRequests ?? []).find((r) => r.id === rescueId);
  if (!req) throw new Error('ParkRescue request not found.');
  if (req.status !== 'VERIFIED') {
    throw new Error('Incident must be verified before reallocating the reservation.');
  }

  const booking = db.bookings.find((b) => b.id === req.bookingId);
  const origSlot = db.slots.find((s) => s.id === req.originalSlotId);
  const replSlot = db.slots.find((s) => s.id === replacementSlotId);
  if (!booking || !origSlot || !replSlot) {
    throw new Error('Booking or target slot not found. Original booking preserved.');
  }
  if (replSlot.status !== 'AVAILABLE') {
    throw new Error(`Slot ${replSlot.slotCode} is no longer available. Original booking preserved.`);
  }

  const replCat: VehicleCategory =
    replSlot.vehicleCategory ?? (replSlot.vehicleType === 'TWO_WHEELER' ? 'TWO_WHEELER' : 'SEDAN');
  if (!canSlotFitCategory(replCat, req.vehicleCategory)) {
    throw new Error(`Slot ${replSlot.slotCode} is incompatible with ${req.vehicleCategory}.`);
  }

  const origRate = req.originalHourlyRateInr;
  const replRate = replSlot.hourlyRateInr ?? origRate;
  const diff = (replRate - origRate) * req.durationHours;
  const compensationCredit = Math.max(0, diff);
  const refundCredit = diff < 0 ? Math.abs(diff) : 0;

  // Atomic local state update
  origSlot.status = 'OCCUPIED';
  replSlot.status = 'RESERVED';

  booking.originalSlotId = origSlot.id;
  booking.slotId = replSlot.id;
  booking.locationId = replSlot.locationId;
  booking.compensationCreditInr = compensationCredit;
  booking.refundCreditInr = refundCredit;
  if (refundCredit > 0) {
    booking.totalAmount = replRate * req.durationHours;
  }
  booking.status = 'REALLOCATED';
  if (booking.qrPass) {
    booking.qrPass.slotCode = replSlot.slotCode;
    const newLoc = db.locations.find((l) => l.id === replSlot.locationId);
    if (newLoc) booking.qrPass.locationName = newLoc.nameEn;
  }

  const origLoc = db.locations.find((l) => l.id === origSlot.locationId);
  if (origLoc) {
    origLoc.successfulRecoveries = (origLoc.successfulRecoveries ?? 0) + 1;
  }

  syncLocationCounts(db, origSlot.locationId);
  syncLocationCounts(db, replSlot.locationId);

  req.replacementSlotId = replSlot.id;
  req.replacementSlotCode = replSlot.slotCode;
  req.replacementHourlyRateInr = replRate;
  req.priceDifferenceInr = diff;
  req.compensationCreditInr = compensationCredit;
  req.refundCreditInr = refundCredit;
  req.bookingStatus = booking.status;
  req.status = 'TRANSFERRED';
  req.resolvedAtIst = new Date().toISOString();
  req.resolutionMessage = PARK_RESCUE_SUCCESS_MESSAGE;

  db.notifications.unshift({
    id: db.nextId++,
    userId: booking.userId,
    titleKn: 'ParkRescue ಯಶಸ್ವಿಯಾಗಿದೆ',
    titleEn: 'ParkRescue Transfer Complete',
    messageKn: `ಬುಕ್ಕಿಂಗ್ ${booking.bookingCode}: ಸ್ಲಾಟ್ ${origSlot.slotCode} → ${replSlot.slotCode} ಗೆ ವರ್ಗಾಯಿಸಲಾಗಿದೆ.`,
    messageEn: `Booking ${booking.bookingCode} transferred from ${origSlot.slotCode} to ${replSlot.slotCode}.`,
    isRead: false,
    createdAt: new Date().toISOString(),
  });

  saveDb(db);
  return { message: PARK_RESCUE_SUCCESS_MESSAGE, rescue: req };
}

export function resetJayanagarDemoScenarioLocal(): RescueRequestItem {
  const db = loadDb();
  const jayLoc = db.locations.find((l) => l.slug === 'jayanagar-4th-block');
  if (!jayLoc) throw new Error('Jayanagar facility missing.');

  const slotA12 = db.slots.find((s) => s.locationId === jayLoc.id && s.slotCode === 'A12');
  const slotB05 = db.slots.find((s) => s.locationId === jayLoc.id && s.slotCode === 'B05');
  const slotC08 = db.slots.find((s) => s.locationId === jayLoc.id && s.slotCode === 'C08');
  const slotD11 = db.slots.find((s) => s.locationId === jayLoc.id && s.slotCode === 'D11');

  if (slotA12) slotA12.status = 'RESERVED';
  if (slotB05) slotB05.status = 'AVAILABLE';
  if (slotC08) slotC08.status = 'AVAILABLE';
  if (slotD11) slotD11.status = 'AVAILABLE';
  syncLocationCounts(db, jayLoc.id);

  const today = new Date().toISOString().slice(0, 10);
  let demoBooking = db.bookings.find((b) => b.bookingCode === 'BLR-DEMO-A12');
  if (!demoBooking && slotA12) {
    demoBooking = {
      id: db.nextId++,
      bookingCode: 'BLR-DEMO-A12',
      userId: 1,
      locationId: jayLoc.id,
      slotId: slotA12.id,
      originalSlotId: slotA12.id,
      vehicleNumber: 'KA03AB1234',
      vehicleType: 'FOUR_WHEELER',
      vehicleCategory: 'SEDAN',
      bookingDate: today,
      entryTime: '10:00',
      exitTime: '13:00',
      durationHours: 3,
      originalHourlyRateInr: 30,
      totalAmount: 90,
      status: 'CONFIRMED',
      paymentStatus: 'PAID',
      createdAt: new Date().toISOString(),
    };
    db.bookings.unshift(demoBooking);
  } else if (demoBooking && slotA12) {
    demoBooking.locationId = jayLoc.id;
    demoBooking.slotId = slotA12.id;
    demoBooking.originalSlotId = slotA12.id;
    demoBooking.status = 'CONFIRMED';
    demoBooking.originalHourlyRateInr = 30;
    demoBooking.totalAmount = 90;
    demoBooking.compensationCreditInr = 0;
    demoBooking.refundCreditInr = 0;
  }

  // Remove any previous rescue request for the demo booking so it runs fresh
  if (demoBooking) {
    db.rescueRequests = (db.rescueRequests ?? []).filter((r) => r.bookingId !== demoBooking!.id);
  }
  saveDb(db);

  return reportRescueFailureLocal({
    bookingId: demoBooking!.id,
    reason: 'RESERVED_SLOT_OCCUPIED',
    customerNotes: 'Demo Scenario: Arrived at Jayanagar Slot A12 and found another vehicle parked in the bay.',
    confirmedByCustomer: true,
    preferAccessible: false,
    preferCovered: true,
  });
}
