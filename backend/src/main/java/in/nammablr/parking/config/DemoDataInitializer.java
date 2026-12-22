package in.nammablr.parking.config;

import in.nammablr.parking.model.*;
import in.nammablr.parking.repository.BookingRepository;
import in.nammablr.parking.repository.ParkingFacilityRepository;
import in.nammablr.parking.repository.ParkingSlotRepository;
import org.springframework.boot.CommandLineRunner;
import org.springframework.stereotype.Component;

import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.util.List;

/**
 * Seeds demonstration Bengaluru facilities (clearly flagged as demonstrationData = true)
 * including the exact Jayanagar ParkRescue scenario: Slot A12 booked -> B05 (100m, ₹30/hr),
 * C08 (250m, ₹25/hr), D11 (400m, ₹40/hr).
 */
@Component
public class DemoDataInitializer implements CommandLineRunner {

    private static final ZoneId IST = ZoneId.of("Asia/Kolkata");

    private final ParkingFacilityRepository facilityRepo;
    private final ParkingSlotRepository slotRepo;
    private final BookingRepository bookingRepo;

    public DemoDataInitializer(
            ParkingFacilityRepository facilityRepo,
            ParkingSlotRepository slotRepo,
            BookingRepository bookingRepo
    ) {
        this.facilityRepo = facilityRepo;
        this.slotRepo = slotRepo;
        this.bookingRepo = bookingRepo;
    }

    @Override
    public void run(String... args) {
        if (facilityRepo.count() > 0) {
            return;
        }

        List<ParkingFacility> facilities = List.of(
                new ParkingFacility("jayanagar-4th-block",
                        "Jayanagar 4th Block Smart Plaza (Demo)", "ಜಯನಗರ 4ನೇ ಬ್ಲಾಕ್ ಸ್ಮಾರ್ಟ್ ಪ್ಲಾಜಾ",
                        "Jayanagar", "11th Main Road, Jayanagar 4th Block, Bengaluru 560011",
                        "11ನೇ ಮುಖ್ಯ ರಸ್ತೆ, ಜಯನಗರ 4ನೇ ಬ್ಲಾಕ್, ಬೆಂಗಳೂರು 560011",
                        12.9250, 77.5838, 20, 30, true, true, true, "06:00 - 23:00 IST",
                        42, 3, 3, 0),
                new ParkingFacility("koramangala-4th",
                        "Koramangala 4th Block Smart Park (Demo)", "ಕೋರಮಂಗಲ 4ನೇ ಬ್ಲಾಕ್ ಸ್ಮಾರ್ಟ್ ಪಾರ್ಕ್",
                        "Koramangala", "80 Feet Road, Sony World Signal, Bengaluru 560034",
                        "80 ಅಡಿ ರಸ್ತೆ, ಸೋನಿ ವರ್ಲ್ಡ್ ಜಂಕ್ಷನ್, ಬೆಂಗಳೂರು 560034",
                        12.9352, 77.6245, 20, 40, true, true, true, "24 Hours IST",
                        35, 1, 1, 0),
                new ParkingFacility("indiranagar-100ft",
                        "Indiranagar 100ft Road Smart Deck (Demo)", "ಇಂದಿರಾನಗರ 100 ಫೀಟ್ ರೋಡ್ ಡೆಕ್",
                        "Indiranagar", "100 Feet Road, CMH Junction, Bengaluru 560038",
                        "100 ಅಡಿ ರಸ್ತೆ, ಸಿಎಂಎಚ್ ಜಂಕ್ಷನ್, ಬೆಂಗಳೂರು 560038",
                        12.9784, 77.6408, 20, 50, true, true, true, "06:00 - 23:45 IST",
                        31, 2, 2, 0),
                new ParkingFacility("whitefield-itpl",
                        "Whitefield ITPL Metro Park (Demo)", "ವೈಟ್‌ಫೀಲ್ಡ್ ಐಟಿಪಿಎಲ್ ಮೆಟ್ರೋ ಪಾರ್ಕ್",
                        "Whitefield", "ITPL Main Road, Pattandur Agrahara, Bengaluru 560066",
                        "ಐಟಿಪಿಎಲ್ ಮುಖ್ಯ ರಸ್ತೆ, ವೈಟ್‌ಫೀಲ್ಡ್, ಬೆಂಗಳೂರು 560066",
                        12.9855, 77.7365, 20, 40, true, true, true, "24 Hours IST",
                        44, 3, 2, 0),
                new ParkingFacility("electronic-city-p1",
                        "Electronic City Phase 1 Tech Hub (Demo)", "ಎಲೆಕ್ಟ್ರಾನಿಕ್ ಸಿಟಿ ಹಂತ 1 ಹಬ್",
                        "Electronic City", "Hosur Main Road, Phase 1, Bengaluru 560100",
                        "ಹೊಸೂರು ಮುಖ್ಯ ರಸ್ತೆ, ಹಂತ 1, ಬೆಂಗಳೂರು 560100",
                        12.8452, 77.6602, 20, 40, true, true, true, "24 Hours IST",
                        50, 2, 2, 1),
                new ParkingFacility("btm-layout-2nd",
                        "BTM Layout 2nd Stage Hub (Demo)", "ಬಿಟಿಎಂ ಲೇಔಟ್ 2ನೇ ಹಂತ ಹಬ್",
                        "BTM Layout", "16th Main Road, BTM 2nd Stage, Bengaluru 560076",
                        "16ನೇ ಮುಖ್ಯ ರಸ್ತೆ, ಬಿಟಿಎಂ 2ನೇ ಹಂತ, ಬೆಂಗಳೂರು 560076",
                        12.9166, 77.6101, 20, 30, true, false, false, "06:00 - 23:00 IST",
                        2, 0, 0, 0) // Intentionally below min-history (5) -> "Insufficient data"
        );

        facilityRepo.saveAll(facilities);

        // Seed exact Jayanagar Demonstration Scenario Slots
        ParkingFacility jayanagar = facilities.get(0);
        ParkingSlot slotA12 = slotRepo.save(new ParkingSlot(jayanagar, "A12", "Level 1",
                VehicleCategory.SEDAN, SlotStatus.RESERVED, 30, 0, 24, true, false, true));
        slotRepo.save(new ParkingSlot(jayanagar, "B05", "Level 1",
                VehicleCategory.SEDAN, SlotStatus.AVAILABLE, 30, 100, 24, true, false, true));
        slotRepo.save(new ParkingSlot(jayanagar, "C08", "Ground",
                VehicleCategory.SEDAN, SlotStatus.AVAILABLE, 25, 250, 24, false, false, true));
        slotRepo.save(new ParkingSlot(jayanagar, "D11", "Level 2",
                VehicleCategory.SUV, SlotStatus.AVAILABLE, 40, 400, 24, true, true, true));
        slotRepo.save(new ParkingSlot(jayanagar, "EV-01", "Ground",
                VehicleCategory.ELECTRIC_VEHICLE, SlotStatus.AVAILABLE, 40, 140, 24, true, true, true));
        slotRepo.save(new ParkingSlot(jayanagar, "TW-01", "Ground",
                VehicleCategory.TWO_WHEELER, SlotStatus.AVAILABLE, 20, 80, 24, false, false, true));

        // Seed representative slots for remaining Bengaluru facilities
        for (int i = 1; i < facilities.size(); i++) {
            ParkingFacility f = facilities.get(i);
            int carRate = f.getBaseFourWheelerRateInr();
            slotRepo.save(new ParkingSlot(f, "TW-01", "Ground", VehicleCategory.TWO_WHEELER, SlotStatus.AVAILABLE, 20, 60, 24, false, false, f.isCoveredFacility()));
            slotRepo.save(new ParkingSlot(f, "HB-02", "Ground", VehicleCategory.HATCHBACK, SlotStatus.AVAILABLE, Math.max(20, carRate - 10), 120, 24, f.isWheelChairAccessible(), false, f.isCoveredFacility()));
            slotRepo.save(new ParkingSlot(f, "SD-03", "Level 1", VehicleCategory.SEDAN, SlotStatus.AVAILABLE, carRate, 180, 24, f.isWheelChairAccessible(), false, f.isCoveredFacility()));
            slotRepo.save(new ParkingSlot(f, "SV-04", "Level 1", VehicleCategory.SUV, SlotStatus.AVAILABLE, Math.min(50, carRate + 10), 260, 24, f.isWheelChairAccessible(), false, f.isCoveredFacility()));
            slotRepo.save(new ParkingSlot(f, "EV-05", "Ground", VehicleCategory.ELECTRIC_VEHICLE, SlotStatus.AVAILABLE, carRate, 150, 24, true, true, true));
        }

        // Seed the active Jayanagar Slot A12 booking for instant ParkRescue walkthrough
        ZonedDateTime entry = ZonedDateTime.now(IST).plusMinutes(15);
        Booking demoBooking = new Booking();
        demoBooking.setBookingCode("BLR-DEMO-A12");
        demoBooking.setCustomerName("Ravi Kumar");
        demoBooking.setCustomerEmail("ravi.kumar@nammablr.in");
        demoBooking.setFacility(jayanagar);
        demoBooking.setSlot(slotA12);
        demoBooking.setOriginalSlot(slotA12);
        demoBooking.setVehicleNumber("KA03AB1234");
        demoBooking.setVehicleCategory(VehicleCategory.SEDAN);
        demoBooking.setEntryTime(entry);
        demoBooking.setExitTime(entry.plusHours(3));
        demoBooking.setDurationHours(3);
        demoBooking.setOriginalHourlyRateInr(30);
        demoBooking.setTotalAmountInr(90);
        demoBooking.setStatus(BookingStatus.CONFIRMED);
        bookingRepo.save(demoBooking);
    }
}
