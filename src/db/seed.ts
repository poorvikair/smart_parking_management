import bcrypt from 'bcryptjs';
import { count, eq } from 'drizzle-orm';
import { db } from './index.ts';
import {
  roles,
  users,
  parkingLocations,
  parkingSlots,
  parkingOperators,
  vehicles,
  bookings,
  payments,
  qrPasses,
  notifications,
  sensorData,
} from './schema.ts';

let seedPromise: Promise<void> | null = null;

export const BENGALURU_SEED_LOCATIONS = [
  {
    slug: 'majestic-kbs',
    nameKn: 'ಮೆಜೆಸ್ಟಿಕ್ ಸ್ಮಾರ್ಟ್ ಪಾರ್ಕಿಂಗ್ ಹಬ್',
    nameEn: 'Majestic KBS Smart Parking Hub',
    locality: 'Majestic',
    addressKn: 'ಕೆಂಪೇಗೌಡ ಬಸ್ ನಿಲ್ದಾಣದ ಪೂರ್ವ ದ್ವಾರ, ಗಾಂಧಿನಗರ, ಬೆಂಗಳೂರು 560009',
    addressEn: 'Kempegowda Bus Station East Gate, Gandhinagar, Bengaluru 560009',
    landmark: 'Nadaprabhu Kempegowda Metro Interchange',
    latitude: 12.9778,
    longitude: 77.5713,
    totalSlots: 16,
    twoWheelerRate: 20,
    fourWheelerRate: 40,
    parkingType: 'MULTI_LEVEL',
    operatingHours: '24 Hours',
    distanceKm: 0.4,
    imageUrl: '/src/assets/images/hero_bengaluru_parking_1796990750141.jpg',
  },
  {
    slug: 'mg-road-metro',
    nameKn: 'ಎಂ.ಜಿ. ರೋಡ್ ಮೆಟ್ರೋ ಪಾರ್ಕಿಂಗ್ ಪ್ಲಾಜಾ',
    nameEn: 'MG Road Metro Parking Plaza',
    locality: 'MG Road',
    addressKn: 'ಮಹಾತ್ಮ ಗಾಂಧಿ ರಸ್ತೆ, ಮೆಟ್ರೋ ನಿಲ್ದಾಣದ ಪಕ್ಕ, ಬೆಂಗಳೂರು 560001',
    addressEn: 'Mahatma Gandhi Road, Adjacent to BMRCL Station, Bengaluru 560001',
    landmark: 'Anil Kumble Circle & Church Street',
    latitude: 12.9756,
    longitude: 77.6066,
    totalSlots: 16,
    twoWheelerRate: 20,
    fourWheelerRate: 40,
    parkingType: 'METRO_HUB',
    operatingHours: '05:30 - 23:30',
    distanceKm: 1.1,
    imageUrl: '/src/assets/images/metro_hub_parking_1796990750691.jpg',
  },
  {
    slug: 'brigade-road-hub',
    nameKn: 'ಬ್ರಿಗೇಡ್ ರೋಡ್ ರೆಸ್ಟ್ ಹೌಸ್ ಪಾರ್ಕಿಂಗ್',
    nameEn: 'Brigade Road Crescent Parking Hub',
    locality: 'Brigade Road',
    addressKn: 'ರೆಸ್ಟ್ ಹೌಸ್ ಕ್ರೆಸೆಂಟ್ ರಸ್ತೆ, ಶಾಂತಲಾ ನಗರ, ಬೆಂಗಳೂರು 560001',
    addressEn: 'Rest House Crescent Road, Shanthala Nagar, Bengaluru 560001',
    landmark: 'Brigade Road Shopping Arcade',
    latitude: 12.9718,
    longitude: 77.6074,
    totalSlots: 14,
    twoWheelerRate: 25,
    fourWheelerRate: 50,
    parkingType: 'MULTI_LEVEL',
    operatingHours: '07:00 - 23:30',
    distanceKm: 1.4,
    imageUrl: '/src/assets/images/ev_smart_parking_1796990751689.jpg',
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
    slug: 'jp-nagar-central',
    nameKn: 'ಜೆ.ಪಿ. ನಗರ ಸೆಂಟ್ರಲ್ ಮೆಟ್ರೋ ಪಾರ್ಕ್',
    nameEn: 'JP Nagar Central Metro Park',
    locality: 'JP Nagar',
    addressKn: 'ಕನಕಪುರ ಮುಖ್ಯ ರಸ್ತೆ, 2ನೇ ಹಂತ, ಬೆಂಗಳೂರು 560078',
    addressEn: 'Kanakapura Main Road, Phase 2, JP Nagar, Bengaluru 560078',
    landmark: 'JP Nagar Green Line Metro',
    latitude: 12.9063,
    longitude: 77.5857,
    totalSlots: 12,
    twoWheelerRate: 20,
    fourWheelerRate: 40,
    parkingType: 'METRO_HUB',
    operatingHours: '05:30 - 23:00',
    distanceKm: 4.2,
    imageUrl: '/src/assets/images/metro_hub_parking_1796990750691.jpg',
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
    slug: 'banashankari-ttmc',
    nameKn: 'ಬನಶಂಕರಿ ಟಿಟಿಎಂಸಿ ಟ್ರಾನ್ಸಿಟ್ ಪಾರ್ಕ್',
    nameEn: 'Banashankari TTMC Transit Park',
    locality: 'Banashankari',
    addressKn: 'ಔಟರ್ ರಿಂಗ್ ರೋಡ್, ಬನಶಂಕರಿ ದೇವಸ್ಥಾನ ಹತ್ತಿರ, ಬೆಂಗಳೂರು 560070',
    addressEn: 'Outer Ring Road, Near Banashankari Temple, Bengaluru 560070',
    landmark: 'Banashankari TTMC & Metro',
    latitude: 12.9255,
    longitude: 77.5468,
    totalSlots: 12,
    twoWheelerRate: 15,
    fourWheelerRate: 30,
    parkingType: 'MULTI_LEVEL',
    operatingHours: '05:00 - 23:00',
    distanceKm: 5.1,
    imageUrl: '/src/assets/images/operator_scanner_bay_1796990750683.jpg',
  },
  {
    slug: 'malleshwaram-8th',
    nameKn: 'ಮಲ್ಲೇಶ್ವರಂ 8ನೇ ಕ್ರಾಸ್ ಸ್ಮಾರ್ಟ್ ಪಾರ್ಕ್',
    nameEn: 'Malleshwaram Sampige Smart Park',
    locality: 'Malleshwaram',
    addressKn: 'ಸಂಪಿಗೆ ರಸ್ತೆ, ಮಂತ್ರಿ ಸ್ಕ್ವೇರ್ ಹತ್ತಿರ, ಬೆಂಗಳೂರು 560003',
    addressEn: 'Sampige Road, Near Mantri Square Metro, Malleshwaram, Bengaluru 560003',
    landmark: 'Mantri Square Sampige Road',
    latitude: 12.9917,
    longitude: 77.5712,
    totalSlots: 12,
    twoWheelerRate: 20,
    fourWheelerRate: 40,
    parkingType: 'UNDERGROUND',
    operatingHours: '06:00 - 23:00',
    distanceKm: 2.2,
    imageUrl: '/src/assets/images/hero_bengaluru_parking_1796990750141.jpg',
  },
  {
    slug: 'rajajinagar-orion',
    nameKn: 'ರಾಜಾಜಿನಗರ ಮೆಟ್ರೋ ಗೇಟ್‌ವೇ ಪಾರ್ಕಿಂಗ್',
    nameEn: 'Rajajinagar Metro Gateway Park',
    locality: 'Rajajinagar',
    addressKn: 'ಡಾ. ರಾಜ್‌ಕುಮಾರ್ ರಸ್ತೆ, ಬ್ರಿಗೇಡ್ ಗೇಟ್‌ವೇ ಹತ್ತಿರ, ಬೆಂಗಳೂರು 560055',
    addressEn: 'Dr. Rajkumar Road, Near Brigade Gateway, Rajajinagar, Bengaluru 560055',
    landmark: 'Sandal Soap Factory Metro',
    latitude: 13.0110,
    longitude: 77.5549,
    totalSlots: 12,
    twoWheelerRate: 20,
    fourWheelerRate: 40,
    parkingType: 'MULTI_LEVEL',
    operatingHours: '06:00 - 23:30',
    distanceKm: 3.9,
    imageUrl: '/src/assets/images/metro_hub_parking_1796990750691.jpg',
  },
  {
    slug: 'vijayanagar-ttmc',
    nameKn: 'ವಿಜಯನಗರ ಟಿಟಿಎಂಸಿ ಮಲ್ಟಿ-ಲೆವೆಲ್ ಪಾರ್ಕ್',
    nameEn: 'Vijayanagar TTMC Multi-Level Park',
    locality: 'Vijayanagar',
    addressKn: 'ಕಾರ್ಡ್ ರೋಡ್, ವಿಜಯನಗರ ಮೆಟ್ರೋ ನಿಲ್ದಾಣದ ಪಕ್ಕ, ಬೆಂಗಳೂರು 560040',
    addressEn: 'Chord Road, Adjacent to Vijayanagar Metro, Bengaluru 560040',
    landmark: 'Vijayanagar Metro Station',
    latitude: 12.9708,
    longitude: 77.5327,
    totalSlots: 12,
    twoWheelerRate: 15,
    fourWheelerRate: 30,
    parkingType: 'MULTI_LEVEL',
    operatingHours: '05:30 - 23:00',
    distanceKm: 4.5,
    imageUrl: '/src/assets/images/operator_scanner_bay_1796990750683.jpg',
  },
  {
    slug: 'silk-board-junction',
    nameKn: 'ಸಿಲ್ಕ್ ಬೋರ್ಡ್ ಜಂಕ್ಷನ್ ಎಕ್ಸ್‌ಪ್ರೆಸ್ ಪಾರ್ಕ್',
    nameEn: 'Silk Board Junction Express Park',
    locality: 'Silk Board',
    addressKn: 'ಹೊಸೂರು ರಸ್ತೆ & ಒಆರ್‌ಆರ್ ಜಂಕ್ಷನ್, ಬಿಟಿಎಂ 2ನೇ ಹಂತ, ಬೆಂಗಳೂರು 560068',
    addressEn: 'Hosur Road & ORR Junction, BTM 2nd Stage, Bengaluru 560068',
    landmark: 'Central Silk Board Flyover',
    latitude: 12.9177,
    longitude: 77.6238,
    totalSlots: 12,
    twoWheelerRate: 20,
    fourWheelerRate: 40,
    parkingType: 'SURFACE',
    operatingHours: '24 Hours',
    distanceKm: 5.8,
    imageUrl: '/src/assets/images/operator_scanner_bay_1796990750683.jpg',
  },
  {
    slug: 'ksr-railway-station',
    nameKn: 'ಕ್ರಾಂತಿವೀರ ಸಂಗೊಳ್ಳಿ ರಾಯಣ್ಣ ರೈಲ್ವೆ ನಿಲ್ದಾಣ ಹಬ್',
    nameEn: 'KSR Bengaluru City Railway Station Hub',
    locality: 'Bengaluru City Railway Station',
    addressKn: 'ಗುಬ್ಬಿ ತೋಟದಪ್ಪ ರಸ್ತೆ, ಪ್ಲಾಟ್‌ಫಾರ್ಮ್ 1 ಪ್ರವೇಶ, ಬೆಂಗಳೂರು 560023',
    addressEn: 'Gubbi Thotadappa Road, Platform 1 Entrance, Bengaluru 560023',
    landmark: 'KSR City Railway Station Main Gate',
    latitude: 12.9781,
    longitude: 77.5698,
    totalSlots: 16,
    twoWheelerRate: 20,
    fourWheelerRate: 45,
    parkingType: 'SURFACE',
    operatingHours: '24 Hours',
    distanceKm: 0.6,
    imageUrl: '/src/assets/images/hero_bengaluru_parking_1796990750141.jpg',
  },
  {
    slug: 'kial-airport-p4',
    nameKn: 'ಕೆಂಪೇಗೌಡ ಅಂತಾರಾಷ್ಟ್ರೀಯ ವಿಮಾನ ನಿಲ್ದಾಣ ಪಿ4 ಹಬ್',
    nameEn: 'Kempegowda International Airport P4 Hub',
    locality: 'Kempegowda International Airport',
    addressKn: 'ದೇವನಹಳ್ಳಿ ಟರ್ಮಿನಲ್ 1 & 2 ಸಂಪರ್ಕ ರಸ್ತೆ, ಬೆಂಗಳೂರು 560300',
    addressEn: 'Devanahalli Terminal 1 & 2 Link Road, Bengaluru 560300',
    landmark: 'KIAL Terminal 2 Arrival Plaza',
    latitude: 13.1986,
    longitude: 77.7066,
    totalSlots: 16,
    twoWheelerRate: 30,
    fourWheelerRate: 60,
    parkingType: 'MULTI_LEVEL',
    operatingHours: '24 Hours',
    distanceKm: 29.5,
    imageUrl: '/src/assets/images/ev_smart_parking_1796990751689.jpg',
  },
];

async function runSeed(): Promise<void> {
  const [{ value: existingLocationsCount }] = await db.select({ value: count() }).from(parkingLocations);
  if (existingLocationsCount > 0) {
    return;
  }

  // 1. Roles
  const roleNames = [
    { name: 'CUSTOMER', description: 'Bengaluru Commuter / Customer' },
    { name: 'OPERATOR', description: 'On-Site Parking Gate & QR Operator' },
    { name: 'ADMIN', description: 'Smart Parking Platform Administrator' },
  ];
  for (const r of roleNames) {
    await db.insert(roles).values(r).onConflictDoNothing();
  }
  const allRoles = await db.select().from(roles);
  const roleMap = Object.fromEntries(allRoles.map((r) => [r.name, r.id]));

  // 2. Demo Accounts (bcrypt hashed)
  const customerPass = await bcrypt.hash('Parking@123', 10);
  const operatorPass = await bcrypt.hash('Operator@123', 10);
  const adminPass = await bcrypt.hash('Admin@123', 10);

  const [customerUser] = await db
    .insert(users)
    .values({
      uid: 'demo_customer_ravi',
      fullName: 'ರವಿ ಕುಮಾರ್ (Ravi Kumar)',
      email: 'ravi.kumar@nammablr.in',
      mobile: '+919845011223',
      passwordHash: customerPass,
      preferredLanguage: 'kn',
      roleId: roleMap['CUSTOMER'],
      roleName: 'CUSTOMER',
    })
    .onConflictDoNothing()
    .returning();

  const [operatorUser] = await db
    .insert(users)
    .values({
      uid: 'demo_operator_manjunath',
      fullName: 'ಮಂಜುನಾಥ್ ಗೌಡ (Manjunath Gowda)',
      email: 'operator@nammablr.in',
      mobile: '+919845022334',
      passwordHash: operatorPass,
      preferredLanguage: 'kn',
      roleId: roleMap['OPERATOR'],
      roleName: 'OPERATOR',
    })
    .onConflictDoNothing()
    .returning();

  await db
    .insert(users)
    .values({
      uid: 'demo_admin_kavya',
      fullName: 'ಕಾವ್ಯ ಶೆಟ್ಟಿ (Kavya Shetty)',
      email: 'admin@nammablr.in',
      mobile: '+919845033445',
      passwordHash: adminPass,
      preferredLanguage: 'kn',
      roleId: roleMap['ADMIN'],
      roleName: 'ADMIN',
    })
    .onConflictDoNothing()
    .returning();

  // 3. Locations & Slots
  const insertedLocations: Array<{ id: number; slug: string; nameEn: string; nameKn: string }> = [];

  for (let locIdx = 0; locIdx < BENGALURU_SEED_LOCATIONS.length; locIdx++) {
    const loc = BENGALURU_SEED_LOCATIONS[locIdx];
    const slotDefs: Array<{
      slotCode: string;
      floor: string;
      vehicleType: 'TWO_WHEELER' | 'FOUR_WHEELER';
      status: 'AVAILABLE' | 'OCCUPIED' | 'RESERVED' | 'OUT_OF_SERVICE';
      sensorId: string;
    }> = [];

    for (let i = 1; i <= loc.totalSlots; i++) {
      const isTwoWheeler = i <= Math.floor(loc.totalSlots / 2);
      const prefix = isTwoWheeler ? 'TW' : 'FW';
      const num = String(i).padStart(2, '0');
      let status: 'AVAILABLE' | 'OCCUPIED' | 'RESERVED' | 'OUT_OF_SERVICE' = 'AVAILABLE';
      if (i % 5 === 0) status = 'OCCUPIED';
      else if (i % 7 === 0) status = 'RESERVED';
      else if (i === loc.totalSlots && locIdx % 3 === 0) status = 'OUT_OF_SERVICE';

      slotDefs.push({
        slotCode: `${prefix}-${num}`,
        floor: isTwoWheeler ? 'G-Level' : 'B1-Level',
        vehicleType: isTwoWheeler ? 'TWO_WHEELER' : 'FOUR_WHEELER',
        status,
        sensorId: `ESP32-${loc.slug.slice(0, 3).toUpperCase()}-${num}`,
      });
    }

    const availableCount = slotDefs.filter((s) => s.status === 'AVAILABLE').length;

    const [createdLoc] = await db
      .insert(parkingLocations)
      .values({
        ...loc,
        availableSlots: availableCount,
      })
      .returning();

    insertedLocations.push(createdLoc);

    const createdSlots = await db
      .insert(parkingSlots)
      .values(
        slotDefs.map((s) => ({
          locationId: createdLoc.id,
          slotCode: s.slotCode,
          floor: s.floor,
          vehicleType: s.vehicleType,
          status: s.status,
          sensorId: s.sensorId,
        }))
      )
      .returning();

    if (locIdx < 4 && createdSlots.length > 0) {
      await db.insert(sensorData).values({
        sensorId: createdSlots[0].sensorId,
        locationId: createdLoc.id,
        slotId: createdSlots[0].id,
        reportedStatus: createdSlots[0].status,
        batteryPct: 96 - locIdx * 2,
      });
    }
  }

  // 4. Operator assignment to Majestic Hub
  if (operatorUser && insertedLocations.length > 0) {
    await db
      .insert(parkingOperators)
      .values({
        userId: operatorUser.id,
        locationId: insertedLocations[0].id,
        shift: '06:00 - 14:00',
        badgeNumber: 'BLR-OP-001',
      })
      .onConflictDoNothing();
  }

  // 5. Customer vehicles, historical + active bookings, payments, QR passes, notifications
  if (customerUser && insertedLocations.length >= 3) {
    await db.insert(vehicles).values([
      {
        userId: customerUser.id,
        registrationNumber: 'KA-01-MJ-4821',
        vehicleType: 'FOUR_WHEELER',
        modelName: 'Tata Nexon EV',
      },
      {
        userId: customerUser.id,
        registrationNumber: 'KA-05-HN-9014',
        vehicleType: 'TWO_WHEELER',
        modelName: 'Ather 450X',
      },
    ]);

    const majesticSlots = await db
      .select()
      .from(parkingSlots)
      .where(eq(parkingSlots.locationId, insertedLocations[0].id));
    const mgSlots = await db
      .select()
      .from(parkingSlots)
      .where(eq(parkingSlots.locationId, insertedLocations[1].id));

    const today = new Date().toISOString().slice(0, 10);
    const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);

    const activeSlot = majesticSlots.find((s) => s.status === 'RESERVED') || majesticSlots[0];
    const completedSlot = mgSlots[1];

    const [activeBooking] = await db
      .insert(bookings)
      .values({
        bookingCode: 'BLR-2026-8410',
        userId: customerUser.id,
        locationId: insertedLocations[0].id,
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
      })
      .returning();

    const [completedBooking] = await db
      .insert(bookings)
      .values({
        bookingCode: 'BLR-2026-8392',
        userId: customerUser.id,
        locationId: insertedLocations[1].id,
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
      })
      .returning();

    await db.insert(payments).values([
      {
        bookingId: activeBooking.id,
        userId: customerUser.id,
        transactionId: 'UPI-BLR-9940182',
        amount: 120,
        method: 'UPI',
        status: 'SUCCESS',
        maskedDetail: 'ravi***@okicici',
      },
      {
        bookingId: completedBooking.id,
        userId: customerUser.id,
        transactionId: 'CARD-BLR-8821045',
        amount: 60,
        method: 'CARD',
        status: 'SUCCESS',
        maskedDetail: 'VISA **** 4821',
      },
    ]);

    await db.insert(qrPasses).values([
      {
        bookingId: activeBooking.id,
        qrToken: 'NP-QR-BLR-2026-8410-K9A',
        customerName: customerUser.fullName,
        vehicleNumber: 'KA-01-MJ-4821',
        locationName: insertedLocations[0].nameEn,
        slotCode: activeSlot.slotCode,
        entryTime: `${today} 10:00`,
        exitTime: `${today} 13:00`,
        paymentStatus: 'PAID',
        isVerified: false,
      },
      {
        bookingId: completedBooking.id,
        qrToken: 'NP-QR-BLR-2026-8392-M2C',
        customerName: customerUser.fullName,
        vehicleNumber: 'KA-05-HN-9014',
        locationName: insertedLocations[1].nameEn,
        slotCode: completedSlot.slotCode,
        entryTime: `${yesterday} 14:00`,
        exitTime: `${yesterday} 17:00`,
        paymentStatus: 'PAID',
        isVerified: true,
        verifiedAt: new Date(Date.now() - 86400000),
      },
    ]);

    await db.insert(notifications).values([
      {
        userId: customerUser.id,
        titleKn: 'ಬುಕ್ಕಿಂಗ್ ದೃಢೀಕರಿಸಲಾಗಿದೆ',
        titleEn: 'Booking Confirmed',
        messageKn: `ಮೆಜೆಸ್ಟಿಕ್ ಸ್ಮಾರ್ಟ್ ಪಾರ್ಕಿಂಗ್ ಹಬ್‌ನಲ್ಲಿ ಸ್ಲಾಟ್ ${activeSlot.slotCode} ಕಾಯ್ದಿರಿಸಲಾಗಿದೆ.`,
        messageEn: `Slot ${activeSlot.slotCode} reserved at Majestic KBS Smart Parking Hub.`,
        isRead: false,
      },
      {
        userId: customerUser.id,
        titleKn: 'ಪಾವತಿ ಯಶಸ್ವಿಯಾಗಿದೆ',
        titleEn: 'Payment Successful',
        messageKn: '₹120 UPI ಪಾವತಿ ಸ್ವೀಕರಿಸಲಾಗಿದೆ (UPI-BLR-9940182).',
        messageEn: '₹120 UPI payment received (UPI-BLR-9940182).',
        isRead: true,
      },
    ]);
  }
}

export async function ensureSeeded(): Promise<void> {
  if (!seedPromise) {
    seedPromise = runSeed().catch((err) => {
      seedPromise = null;
      throw err;
    });
  }
  return seedPromise;
}
