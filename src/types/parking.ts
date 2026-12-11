export type Lang = 'kn' | 'en';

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
  stats?: SlotStats;
}

export interface ParkingSlotItem {
  id: number;
  locationId: number;
  slotCode: string;
  floor: string;
  vehicleType: 'TWO_WHEELER' | 'FOUR_WHEELER';
  status: 'AVAILABLE' | 'OCCUPIED' | 'RESERVED' | 'OUT_OF_SERVICE';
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
  vehicleNumber: string;
  vehicleType: 'TWO_WHEELER' | 'FOUR_WHEELER';
  bookingDate: string;
  entryTime: string;
  exitTime: string;
  durationHours: number;
  totalAmount: number;
  status: 'CONFIRMED' | 'CHECKED_IN' | 'COMPLETED' | 'CANCELLED';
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
