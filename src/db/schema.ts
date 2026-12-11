import {
  pgTable,
  serial,
  text,
  integer,
  doublePrecision,
  boolean,
  timestamp,
  index,
} from 'drizzle-orm/pg-core';

export const roles = pgTable('roles', {
  id: serial('id').primaryKey(),
  name: text('name').notNull().unique(), // CUSTOMER | OPERATOR | ADMIN
  description: text('description').notNull(),
});

export const users = pgTable(
  'users',
  {
    id: serial('id').primaryKey(),
    uid: text('uid').notNull().unique(), // Firebase UID or local_<uuid>
    fullName: text('full_name').notNull(),
    email: text('email').notNull().unique(),
    mobile: text('mobile').notNull(),
    passwordHash: text('password_hash'),
    preferredLanguage: text('preferred_language').notNull().default('kn'), // kn | en
    roleId: integer('role_id')
      .references(() => roles.id)
      .notNull(),
    roleName: text('role_name').notNull().default('CUSTOMER'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('users_email_idx').on(table.email), index('users_mobile_idx').on(table.mobile)]
);

export const parkingLocations = pgTable(
  'parking_locations',
  {
    id: serial('id').primaryKey(),
    slug: text('slug').notNull().unique(),
    nameKn: text('name_kn').notNull(),
    nameEn: text('name_en').notNull(),
    locality: text('locality').notNull(),
    addressKn: text('address_kn').notNull(),
    addressEn: text('address_en').notNull(),
    landmark: text('landmark').notNull(),
    latitude: doublePrecision('latitude').notNull(),
    longitude: doublePrecision('longitude').notNull(),
    totalSlots: integer('total_slots').notNull(),
    availableSlots: integer('available_slots').notNull(),
    twoWheelerRate: integer('two_wheeler_rate').notNull().default(20),
    fourWheelerRate: integer('four_wheeler_rate').notNull().default(40),
    parkingType: text('parking_type').notNull().default('MULTI_LEVEL'), // MULTI_LEVEL | SURFACE | UNDERGROUND | METRO_HUB
    operatingHours: text('operating_hours').notNull().default('24 Hours'),
    distanceKm: doublePrecision('distance_km').notNull().default(1.2),
    imageUrl: text('image_url').notNull(),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('locations_locality_idx').on(table.locality)]
);

export const parkingSlots = pgTable(
  'parking_slots',
  {
    id: serial('id').primaryKey(),
    locationId: integer('location_id')
      .references(() => parkingLocations.id, { onDelete: 'cascade' })
      .notNull(),
    slotCode: text('slot_code').notNull(),
    floor: text('floor').notNull().default('B1'),
    vehicleType: text('vehicle_type').notNull(), // TWO_WHEELER | FOUR_WHEELER
    status: text('status').notNull().default('AVAILABLE'), // AVAILABLE | OCCUPIED | RESERVED | OUT_OF_SERVICE
    sensorId: text('sensor_id').notNull().unique(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [index('slots_location_idx').on(table.locationId), index('slots_status_idx').on(table.status)]
);

export const vehicles = pgTable('vehicles', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  registrationNumber: text('registration_number').notNull(),
  vehicleType: text('vehicle_type').notNull(),
  modelName: text('model_name'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const bookings = pgTable(
  'bookings',
  {
    id: serial('id').primaryKey(),
    bookingCode: text('booking_code').notNull().unique(),
    userId: integer('user_id')
      .references(() => users.id)
      .notNull(),
    locationId: integer('location_id')
      .references(() => parkingLocations.id)
      .notNull(),
    slotId: integer('slot_id')
      .references(() => parkingSlots.id)
      .notNull(),
    vehicleNumber: text('vehicle_number').notNull(),
    vehicleType: text('vehicle_type').notNull(),
    bookingDate: text('booking_date').notNull(),
    entryTime: text('entry_time').notNull(),
    exitTime: text('exit_time').notNull(),
    durationHours: integer('duration_hours').notNull(),
    totalAmount: integer('total_amount').notNull(),
    status: text('status').notNull().default('CONFIRMED'), // CONFIRMED | CHECKED_IN | COMPLETED | CANCELLED
    paymentStatus: text('payment_status').notNull().default('PAID'), // PAID | PENDING | REFUNDED
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('bookings_user_idx').on(table.userId), index('bookings_location_idx').on(table.locationId)]
);

export const payments = pgTable('payments', {
  id: serial('id').primaryKey(),
  bookingId: integer('booking_id')
    .references(() => bookings.id, { onDelete: 'cascade' })
    .notNull(),
  userId: integer('user_id')
    .references(() => users.id)
    .notNull(),
  transactionId: text('transaction_id').notNull().unique(),
  amount: integer('amount').notNull(),
  method: text('method').notNull(), // UPI | CARD | CASH
  status: text('status').notNull().default('SUCCESS'), // SUCCESS | PENDING | REFUNDED
  maskedDetail: text('masked_detail').notNull(),
  paidAt: timestamp('paid_at').defaultNow().notNull(),
});

export const qrPasses = pgTable('qr_passes', {
  id: serial('id').primaryKey(),
  bookingId: integer('booking_id')
    .references(() => bookings.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  qrToken: text('qr_token').notNull().unique(),
  customerName: text('customer_name').notNull(),
  vehicleNumber: text('vehicle_number').notNull(),
  locationName: text('location_name').notNull(),
  slotCode: text('slot_code').notNull(),
  entryTime: text('entry_time').notNull(),
  exitTime: text('exit_time').notNull(),
  paymentStatus: text('payment_status').notNull(),
  isVerified: boolean('is_verified').notNull().default(false),
  verifiedAt: timestamp('verified_at'),
  verifiedByUserId: integer('verified_by_user_id'),
});

export const parkingOperators = pgTable('parking_operators', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  locationId: integer('location_id')
    .references(() => parkingLocations.id, { onDelete: 'cascade' })
    .notNull(),
  shift: text('shift').notNull().default('06:00 - 14:00'),
  badgeNumber: text('badge_number').notNull().unique(),
  assignedAt: timestamp('assigned_at').defaultNow().notNull(),
});

export const sensorData = pgTable('sensor_data', {
  id: serial('id').primaryKey(),
  sensorId: text('sensor_id').notNull(),
  locationId: integer('location_id')
    .references(() => parkingLocations.id, { onDelete: 'cascade' })
    .notNull(),
  slotId: integer('slot_id')
    .references(() => parkingSlots.id, { onDelete: 'cascade' })
    .notNull(),
  reportedStatus: text('reported_status').notNull(),
  batteryPct: integer('battery_pct').notNull().default(98),
  recordedAt: timestamp('recorded_at').defaultNow().notNull(),
});

export const notifications = pgTable('notifications', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  titleKn: text('title_kn').notNull(),
  titleEn: text('title_en').notNull(),
  messageKn: text('message_kn').notNull(),
  messageEn: text('message_en').notNull(),
  isRead: boolean('is_read').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});
