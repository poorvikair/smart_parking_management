export type Lang = 'kn' | 'en';

export type VehicleCategory =
  | 'TWO_WHEELER'
  | 'HATCHBACK'
  | 'SEDAN'
  | 'SUV'
  | 'ELECTRIC_VEHICLE';

export const VEHICLE_CATEGORY_LABELS: Record<VehicleCategory, { en: string; kn: string }> = {
  TWO_WHEELER: { en: 'Two-wheeler', kn: 'ದ್ವಿಚಕ್ರ ವಾಹನ' },
  HATCHBACK: { en: 'Hatchback', kn: 'ಹ್ಯಾಚ್‌ಬ್ಯಾಕ್' },
  SEDAN: { en: 'Sedan', kn: 'ಸೆಡಾನ್' },
  SUV: { en: 'SUV', kn: 'ಎಸ್‌ಯುವಿ (SUV)' },
  ELECTRIC_VEHICLE: { en: 'Electric vehicle', kn: 'ಎಲೆಕ್ಟ್ರಿಕ್ ವಾಹನ (EV)' },
};

export type RescueReason =
  | 'RESERVED_SLOT_OCCUPIED'
  | 'PARKING_AREA_CLOSED'
  | 'SLOT_INACCESSIBLE'
  | 'OTHER_ISSUE';

export const RESCUE_REASON_LABELS: Record<RescueReason, { en: string; kn: string }> = {
  RESERVED_SLOT_OCCUPIED: { en: 'Reserved slot occupied', kn: 'ಕಾಯ್ದಿರಿಸಿದ ಸ್ಲಾಟ್ ಭರ್ತಿಯಾಗಿದೆ' },
  PARKING_AREA_CLOSED: { en: 'Parking area temporarily closed', kn: 'ಪಾರ್ಕಿಂಗ್ ಪ್ರದೇಶ ತಾತ್ಕಾಲಿಕವಾಗಿ ಮುಚ್ಚಿದೆ' },
  SLOT_INACCESSIBLE: { en: 'Slot inaccessible', kn: 'ಸ್ಲಾಟ್ ತಲುಪಲು ಸಾಧ್ಯವಾಗುತ್ತಿಲ್ಲ' },
  OTHER_ISSUE: { en: 'Other parking-related issue', kn: 'ಇತರ ಪಾರ್ಕಿಂಗ್ ಸಮಸ್ಯೆ' },
};

export type RescueStatus =
  | 'PENDING_VERIFICATION'
  | 'VERIFIED'
  | 'REJECTED'
  | 'TRANSFERRED'
  | 'NO_ALTERNATIVES'
  | 'FAILED';

export interface ReliabilityReport {
  facilityId: number;
  facilityNameEn: string;
  facilityNameKn: string;
  locality: string;
  completedReservations: number;
  verifiedFailures: number;
  successfulRecoveries: number;
  repeatedAvailabilityIncidents: number;
  score: number | null;
  label: string;
  formulaExplanation: string;
}

export interface UserProfile {
  id: number;
  uid: string;
  fullName: string;
  email: string;
  mobile: string;
  preferredLanguage: Lang;
  roleName: 'CUSTOMER' | 'OPERATOR' | 'ADMIN';
}

export interface SlotStats {
  available: number;
  occupied: number;
  reserved: number;
  outOfService: number;
  twoWheelerAvailable: number;
  fourWheelerAvailable: number;
}

export interface ParkingLocationItem {
  id: number;
  slug: string;
  nameKn: string;
  nameEn: string;
  locality: string;
  addressKn: string;
  addressEn: string;
  landmark: string;
  latitude: number;
  longitude: number;
  totalSlots: number;
  availableSlots: number;
  twoWheelerRate: number;
  fourWheelerRate: number;
  parkingType: string;
  operatingHours: string;
  distanceKm: number;
  imageUrl: string;
  isActive: boolean;
  coveredFacility?: boolean;
  wheelChairAccessible?: boolean;
  evChargingAvailable?: boolean;
  completedReservations?: number;
  verifiedFailures?: number;
  successfulRecoveries?: number;
  repeatedAvailabilityIncidents?: number;
  reliability?: ReliabilityReport;
  stats?: SlotStats;
}

export interface ParkingSlotItem {
  id: number;
  locationId: number;
  slotCode: string;
  floor: string;
  vehicleType: 'TWO_WHEELER' | 'FOUR_WHEELER';
  vehicleCategory?: VehicleCategory;
  status: 'AVAILABLE' | 'OCCUPIED' | 'RESERVED' | 'OUT_OF_SERVICE' | 'HELD' | 'UNAVAILABLE_PENDING_CHECK';
  hourlyRateInr?: number;
  distanceFromHubMeters?: number;
  maxDurationHours?: number;
  accessibleBay?: boolean;
  evCharger?: boolean;
  coveredBay?: boolean;
  sensorId: string;
  updatedAt: string;
}

export interface QrPassItem {
  id: number;
  bookingId: number;
  qrToken: string;
  customerName: string;
  vehicleNumber: string;
  locationName: string;
  slotCode: string;
  entryTime: string;
  exitTime: string;
  paymentStatus: string;
  isVerified: boolean;
  verifiedAt?: string | null;
}

export interface BookingRecord {
  id: number;
  bookingCode: string;
  userId: number;
  locationId: number;
  slotId: number;
  originalSlotId?: number;
  vehicleNumber: string;
  vehicleType: 'TWO_WHEELER' | 'FOUR_WHEELER';
  vehicleCategory?: VehicleCategory;
  bookingDate: string;
  entryTime: string;
  exitTime: string;
  durationHours: number;
  originalHourlyRateInr?: number;
  totalAmount: number;
  compensationCreditInr?: number;
  refundCreditInr?: number;
  status: 'CONFIRMED' | 'CHECKED_IN' | 'COMPLETED' | 'RESCUE_PENDING' | 'REALLOCATED' | 'CANCELLED';
  paymentStatus: 'PAID' | 'PENDING' | 'REFUNDED';
  createdAt: string;
  location?: ParkingLocationItem | null;
  slot?: ParkingSlotItem | null;
  payment?: {
    transactionId: string;
    method: string;
    status: string;
    maskedDetail: string;
    amount: number;
  } | null;
  qrPass?: QrPassItem | null;
  qrDataUrl?: string | null;
}

export interface RescueAlternative {
  slotId: number;
  slotCode: string;
  facilityId: number;
  facilityNameEn: string;
  facilityNameKn: string;
  locality: string;
  floor: string;
  vehicleCategory: VehicleCategory;
  distanceMeters: number;
  hourlyRateInr: number;
  originalHourlyRateInr: number;
  durationHours: number;
  priceDifferenceInr: number;
  compensationCreditInr: number;
  refundCreditInr: number;
  customerPayableDeltaInr: number;
  accessibleBay: boolean;
  evCharger: boolean;
  coveredBay: boolean;
  facilityReliabilityScore: number | null;
  facilityReliabilityLabel: string;
  totalScore: number;
  distanceScore: number;
  priceScore: number;
  availabilityScore: number;
  reliabilityScore: number;
  accessibilityScore: number;
  explanation: string;
}

export interface RescueRequestItem {
  id: number;
  rescueCode: string;
  bookingId: number;
  bookingCode: string;
  customerName: string;
  vehicleNumber: string;
  vehicleCategory: VehicleCategory;
  bookingStatus: BookingRecord['status'];
  facilityId: number;
  facilityNameEn: string;
  facilityNameKn: string;
  locality: string;
  originalSlotId: number;
  originalSlotCode: string;
  originalHourlyRateInr: number;
  durationHours: number;
  replacementSlotId: number | null;
  replacementSlotCode: string | null;
  replacementHourlyRateInr: number | null;
  reason: RescueReason;
  reasonLabel: string;
  customerNotes: string;
  status: RescueStatus;
  verifiedByAdmin: boolean;
  simulationVerified: boolean;
  verifiedBy: string | null;
  resolutionMessage: string;
  priceDifferenceInr: number;
  compensationCreditInr: number;
  refundCreditInr: number;
  preferAccessible: boolean;
  preferCovered: boolean;
  reportedAtIst: string;
  verifiedAtIst: string | null;
  resolvedAtIst: string | null;
}

export type BackendConnectionMode = 'JAVA_CONNECTED' | 'DEMO_MODE';
