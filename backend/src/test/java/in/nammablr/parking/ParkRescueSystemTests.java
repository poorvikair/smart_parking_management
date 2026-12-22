package in.nammablr.parking;

import in.nammablr.parking.dto.CreateBookingRequest;
import in.nammablr.parking.dto.ReliabilityReportDto;
import in.nammablr.parking.dto.ReportFailureRequest;
import in.nammablr.parking.dto.RescueAlternativeDto;
import in.nammablr.parking.dto.RescueTransferRequest;
import in.nammablr.parking.exception.ApiException;
import in.nammablr.parking.model.*;
import in.nammablr.parking.repository.BookingRepository;
import in.nammablr.parking.repository.ParkingFacilityRepository;
import in.nammablr.parking.repository.ParkingSlotRepository;
import in.nammablr.parking.repository.RescueRequestRepository;
import in.nammablr.parking.service.BookingService;
import in.nammablr.parking.service.ParkRescueService;
import in.nammablr.parking.service.ParkingRecommendationService;
import in.nammablr.parking.service.ParkingReliabilityService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.TestPropertySource;

import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.util.List;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicInteger;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest
@TestPropertySource(properties = {
        "spring.datasource.url=jdbc:h2:mem:nammapark_test;DB_CLOSE_DELAY=-1",
        "spring.jpa.hibernate.ddl-auto=create-drop",
        "app.demo.mode=true"
})
class ParkRescueSystemTests {

    private static final ZoneId IST = ZoneId.of("Asia/Kolkata");

    @Autowired private BookingService bookingService;
    @Autowired private ParkRescueService rescueService;
    @Autowired private ParkingRecommendationService recommendationService;
    @Autowired private ParkingReliabilityService reliabilityService;
    @Autowired private ParkingFacilityRepository facilityRepo;
    @Autowired private ParkingSlotRepository slotRepo;
    @Autowired private BookingRepository bookingRepo;
    @Autowired private RescueRequestRepository rescueRepo;

    private ParkingFacility jayanagar;
    private ParkingSlot slotA12;
    private ParkingSlot slotB05;
    private ParkingSlot slotC08;
    private ParkingSlot slotD11;

    @BeforeEach
    void setupFreshData() {
        rescueRepo.deleteAll();
        bookingRepo.deleteAll();
        slotRepo.deleteAll();
        facilityRepo.deleteAll();

        jayanagar = facilityRepo.save(new ParkingFacility(
                "test-jayanagar", "Jayanagar Test Plaza", "ಜಯನಗರ ಟೆಸ್ಟ್",
                "Jayanagar", "11th Main", "11ನೇ ಮುಖ್ಯ ರಸ್ತೆ",
                12.9250, 77.5838, 20, 30, true, true, true, "06:00-23:00",
                20, 2, 2, 0
        ));

        slotA12 = slotRepo.save(new ParkingSlot(jayanagar, "A12", "Level 1",
                VehicleCategory.SEDAN, SlotStatus.AVAILABLE, 30, 0, 24, true, false, true));
        slotB05 = slotRepo.save(new ParkingSlot(jayanagar, "B05", "Level 1",
                VehicleCategory.SEDAN, SlotStatus.AVAILABLE, 30, 100, 24, true, false, true));
        slotC08 = slotRepo.save(new ParkingSlot(jayanagar, "C08", "Ground",
                VehicleCategory.SEDAN, SlotStatus.AVAILABLE, 25, 250, 24, false, false, true));
        slotD11 = slotRepo.save(new ParkingSlot(jayanagar, "D11", "Level 2",
                VehicleCategory.SUV, SlotStatus.AVAILABLE, 40, 400, 24, true, true, true));
    }

    private CreateBookingRequest sampleBookingReq(Long slotId, VehicleCategory cat) {
        CreateBookingRequest req = new CreateBookingRequest();
        req.setCustomerName("Ravi Kumar");
        req.setCustomerEmail("ravi@nammablr.in");
        req.setFacilityId(jayanagar.getId());
        req.setSlotId(slotId);
        req.setVehicleNumber("KA03AB1234");
        req.setVehicleCategory(cat);
        req.setEntryTime(ZonedDateTime.now(IST).plusHours(1).withSecond(0).withNano(0).toString());
        req.setDurationHours(3);
        return req;
    }

    // 1. Successful booking creation
    @Test
    void testSuccessfulBookingCreation() {
        Booking created = bookingService.createBooking(sampleBookingReq(slotA12.getId(), VehicleCategory.SEDAN));
        assertNotNull(created.getId());
        assertEquals(BookingStatus.CONFIRMED, created.getStatus());
        assertEquals(90, created.getTotalAmountInr());
        assertEquals(SlotStatus.RESERVED, slotRepo.findById(slotA12.getId()).orElseThrow().getStatus());
    }

    // 2. Prevention of duplicate slot bookings
    @Test
    void testPreventDuplicateSlotBooking() {
        bookingService.createBooking(sampleBookingReq(slotA12.getId(), VehicleCategory.SEDAN));
        assertThrows(ApiException.class,
                () -> bookingService.createBooking(sampleBookingReq(slotA12.getId(), VehicleCategory.SEDAN)));
    }

    // 3. Parking failure reporting (must stay PENDING_VERIFICATION, not auto-disable slot)
    @Test
    void testParkingFailureReporting() {
        Booking booking = bookingService.createBooking(sampleBookingReq(slotA12.getId(), VehicleCategory.SEDAN));
        ReportFailureRequest report = new ReportFailureRequest();
        report.setBookingId(booking.getId());
        report.setReason(RescueReason.RESERVED_SLOT_OCCUPIED);
        report.setCustomerNotes("Another car is parked in A12.");
        report.setConfirmedByCustomer(true);

        RescueRequest rescued = rescueService.reportParkingFailure(report);
        assertEquals(RescueStatus.PENDING_VERIFICATION, rescued.getStatus());
        assertEquals(SlotStatus.RESERVED, slotRepo.findById(slotA12.getId()).orElseThrow().getStatus());
    }

    // 4. Replacement slot recommendations (B05, C08, D11 ranked transparently)
    @Test
    void testReplacementSlotRecommendations() {
        Booking booking = bookingService.createBooking(sampleBookingReq(slotA12.getId(), VehicleCategory.SEDAN));
        List<RescueAlternativeDto> alts = recommendationService.recommendAlternatives(booking, false, false);
        assertEquals(3, alts.size());
        assertTrue(alts.get(0).totalScore() >= alts.get(1).totalScore());
        assertTrue(alts.stream().allMatch(a -> !a.slotCode().equals("A12")));
    }

    // 5. Vehicle compatibility validation
    @Test
    void testVehicleCompatibilityValidation() {
        ParkingSlot twoWheelerOnly = slotRepo.save(new ParkingSlot(jayanagar, "TW-09", "Ground",
                VehicleCategory.TWO_WHEELER, SlotStatus.AVAILABLE, 20, 50, 24, false, false, true));

        assertThrows(ApiException.class,
                () -> bookingService.createBooking(sampleBookingReq(twoWheelerOnly.getId(), VehicleCategory.SUV)));
    }

    // 6. Successful atomic reservation transfer
    @Test
    void testSuccessfulReservationTransfer() {
        Booking booking = bookingService.createBooking(sampleBookingReq(slotA12.getId(), VehicleCategory.SEDAN));
        ReportFailureRequest report = new ReportFailureRequest();
        report.setBookingId(booking.getId());
        report.setReason(RescueReason.RESERVED_SLOT_OCCUPIED);
        report.setConfirmedByCustomer(true);

        RescueRequest req = rescueService.reportParkingFailure(report);
        rescueService.verifyRescueRequest(req.getId(), true, true, "DEMO_SIMULATION_MODE", "Confirmed occupied");

        RescueTransferRequest transfer = new RescueTransferRequest();
        transfer.setReplacementSlotId(slotC08.getId()); // cheaper ₹25/hr -> refund credit ₹15
        RescueRequest done = rescueService.transferBookingAtomically(req.getId(), transfer);

        assertEquals(RescueStatus.TRANSFERRED, done.getStatus());
        assertEquals(15, done.getRefundCreditInr());
        assertEquals(SlotStatus.RESERVED, slotRepo.findById(slotC08.getId()).orElseThrow().getStatus());
        assertEquals(SlotStatus.OCCUPIED, slotRepo.findById(slotA12.getId()).orElseThrow().getStatus());
        assertEquals(BookingStatus.REALLOCATED, bookingRepo.findById(booking.getId()).orElseThrow().getStatus());
    }

    // 7. Recovery when no alternatives exist
    @Test
    void testRecoveryWhenNoAlternativesExist() {
        Booking booking = bookingService.createBooking(sampleBookingReq(slotA12.getId(), VehicleCategory.SEDAN));
        slotB05.setStatus(SlotStatus.OCCUPIED);
        slotC08.setStatus(SlotStatus.OCCUPIED);
        slotD11.setStatus(SlotStatus.OCCUPIED);
        slotRepo.saveAll(List.of(slotB05, slotC08, slotD11));

        ReportFailureRequest report = new ReportFailureRequest();
        report.setBookingId(booking.getId());
        report.setReason(RescueReason.PARKING_AREA_CLOSED);
        report.setConfirmedByCustomer(true);
        RescueRequest req = rescueService.reportParkingFailure(report);

        RescueRequest verified = rescueService.verifyRescueRequest(req.getId(), true, true, "TEST_ADMIN", "Closed");
        assertEquals(RescueStatus.NO_ALTERNATIVES, verified.getStatus());
    }

    // 8. Simultaneous requests for the same slot (only 1 succeeds)
    @Test
    void testConcurrentRequestsForSameSlot() throws InterruptedException {
        ExecutorService pool = Executors.newFixedThreadPool(2);
        CountDownLatch ready = new CountDownLatch(2);
        CountDownLatch start = new CountDownLatch(1);
        AtomicInteger successCount = new AtomicInteger(0);
        AtomicInteger conflictCount = new AtomicInteger(0);

        Runnable task = () -> {
            ready.countDown();
            try {
                start.await();
                bookingService.createBooking(sampleBookingReq(slotB05.getId(), VehicleCategory.SEDAN));
                successCount.incrementAndGet();
            } catch (Exception e) {
                conflictCount.incrementAndGet();
            }
        };

        pool.submit(task);
        pool.submit(task);
        ready.await();
        start.countDown();
        pool.shutdown();
        assertTrue(pool.awaitTermination(5, TimeUnit.SECONDS));

        assertEquals(1, successCount.get(), "Exactly one concurrent request must succeed");
        assertEquals(1, conflictCount.get(), "Second concurrent request must fail safely");
    }

    // 9. Database rollback when transfer fails (original booking preserved)
    @Test
    void testRollbackWhenTransferFails() {
        Booking booking = bookingService.createBooking(sampleBookingReq(slotA12.getId(), VehicleCategory.SEDAN));
        ReportFailureRequest report = new ReportFailureRequest();
        report.setBookingId(booking.getId());
        report.setReason(RescueReason.SLOT_INACCESSIBLE);
        report.setConfirmedByCustomer(true);
        RescueRequest req = rescueService.reportParkingFailure(report);
        rescueService.verifyRescueRequest(req.getId(), true, true, "TEST_ADMIN", "Verified");

        // Mark target slot occupied before transfer
        slotB05.setStatus(SlotStatus.OCCUPIED);
        slotRepo.save(slotB05);

        RescueTransferRequest badTransfer = new RescueTransferRequest();
        badTransfer.setReplacementSlotId(slotB05.getId());
        assertThrows(ApiException.class, () -> rescueService.transferBookingAtomically(req.getId(), badTransfer));

        // Original booking stays bound to A12 and rescue stays VERIFIED
        Booking stillOriginal = bookingRepo.findById(booking.getId()).orElseThrow();
        assertEquals("A12", stillOriginal.getSlot().getSlotCode());
        assertEquals(RescueStatus.VERIFIED, rescueRepo.findById(req.getId()).orElseThrow().getStatus());
    }

    // 10. Reliability score calculation & Insufficient data threshold
    @Test
    void testReliabilityScoreCalculation() {
        ReliabilityReportDto report = reliabilityService.calculateReport(jayanagar);
        assertNotNull(report.score());
        assertTrue(report.score() >= 0 && report.score() <= 100);
        assertEquals("High Reliability", report.label());

        ParkingFacility fresh = facilityRepo.save(new ParkingFacility(
                "new-btm", "New BTM Hub", "ಹೊಸ ಬಿಟಿಎಂ", "BTM Layout", "16th Main", "16ನೇ ಮುಖ್ಯ ರಸ್ತೆ",
                12.9166, 77.6101, 20, 30, true, false, true, "06:00-23:00",
                2, 0, 0, 0
        ));
        ReliabilityReportDto freshReport = reliabilityService.calculateReport(fresh);
        assertNull(freshReport.score());
        assertEquals("Insufficient data", freshReport.label());
    }
}
