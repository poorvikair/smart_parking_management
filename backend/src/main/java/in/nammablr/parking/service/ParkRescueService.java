package in.nammablr.parking.service;

import in.nammablr.parking.dto.ReportFailureRequest;
import in.nammablr.parking.dto.RescueAlternativeDto;
import in.nammablr.parking.dto.RescueSummaryDto;
import in.nammablr.parking.dto.RescueTransferRequest;
import in.nammablr.parking.exception.ApiException;
import in.nammablr.parking.model.*;
import in.nammablr.parking.repository.BookingRepository;
import in.nammablr.parking.repository.ParkingFacilityRepository;
import in.nammablr.parking.repository.ParkingSlotRepository;
import in.nammablr.parking.repository.RescueRequestRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.util.List;
import java.util.UUID;

/**
 * Core ParkRescue Service:
 * 1. Records customer parking failure reports as PENDING_VERIFICATION (never blindly marks slot unavailable).
 * 2. Allows Admin / explicit Demo Simulation verification.
 * 3. Returns ranked alternatives via ParkingRecommendationService.
 * 4. Executes atomic transactional reallocation with pessimistic locking & price protection.
 */
@Service
public class ParkRescueService {

    private static final ZoneId IST = ZoneId.of("Asia/Kolkata");
    public static final String SUCCESS_MESSAGE =
            "ParkRescue Successful! Your parking reservation has been transferred.";

    private final RescueRequestRepository rescueRepository;
    private final BookingRepository bookingRepository;
    private final ParkingSlotRepository slotRepository;
    private final ParkingFacilityRepository facilityRepository;
    private final ParkingRecommendationService recommendationService;

    public ParkRescueService(
            RescueRequestRepository rescueRepository,
            BookingRepository bookingRepository,
            ParkingSlotRepository slotRepository,
            ParkingFacilityRepository facilityRepository,
            ParkingRecommendationService recommendationService
    ) {
        this.rescueRepository = rescueRepository;
        this.bookingRepository = bookingRepository;
        this.slotRepository = slotRepository;
        this.facilityRepository = facilityRepository;
        this.recommendationService = recommendationService;
    }

    @Transactional
    public RescueRequest reportParkingFailure(ReportFailureRequest request) {
        if (!request.isConfirmedByCustomer()) {
            throw new ApiException(HttpStatus.BAD_REQUEST,
                    "Please confirm that you cannot use your reserved parking slot before submitting.");
        }

        Booking booking = bookingRepository.findById(request.getBookingId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Booking not found."));

        if (booking.getStatus() == BookingStatus.CANCELLED || booking.getStatus() == BookingStatus.COMPLETED) {
            throw new ApiException(HttpStatus.BAD_REQUEST,
                    "Only active reservations can be reported through ParkRescue.");
        }

        // Prevent duplicate open reports on same booking
        boolean hasOpen = rescueRepository.findByBookingIdOrderByReportedAtDesc(booking.getId()).stream()
                .anyMatch(r -> r.getStatus() == RescueStatus.PENDING_VERIFICATION || r.getStatus() == RescueStatus.VERIFIED);
        if (hasOpen) {
            throw new ApiException(HttpStatus.CONFLICT,
                    "An active ParkRescue request already exists for booking " + booking.getBookingCode() + ".");
        }

        booking.setStatus(BookingStatus.RESCUE_PENDING);
        booking.setUpdatedAt(ZonedDateTime.now(IST));
        bookingRepository.save(booking);

        // Slot stays untouched (reserved) until verified — never auto-disable on unverified report
        RescueRequest rescue = new RescueRequest();
        rescue.setRescueCode("RSC-" + UUID.randomUUID().toString().substring(0, 6).toUpperCase());
        rescue.setBooking(booking);
        rescue.setOriginalSlot(booking.getSlot());
        rescue.setReason(request.getReason());
        rescue.setCustomerNotes(request.getCustomerNotes());
        rescue.setPreferAccessible(request.isPreferAccessible());
        rescue.setPreferCovered(request.isPreferCovered());
        rescue.setStatus(RescueStatus.PENDING_VERIFICATION);
        rescue.setResolutionMessage("Incident recorded and awaiting administrator verification.");

        return rescueRepository.save(rescue);
    }

    @Transactional
    public RescueRequest verifyRescueRequest(
            Long rescueId,
            boolean approved,
            boolean simulationMode,
            String verifiedByActor,
            String note
    ) {
        RescueRequest rescue = rescueRepository.findById(rescueId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "ParkRescue request not found."));

        if (rescue.getStatus() != RescueStatus.PENDING_VERIFICATION) {
            throw new ApiException(HttpStatus.CONFLICT,
                    "Only pending rescue reports can be verified (current status: " + rescue.getStatus() + ").");
        }

        rescue.setVerifiedBy(verifiedByActor);
        rescue.setVerifiedAt(ZonedDateTime.now(IST));
        rescue.setSimulationVerified(simulationMode);
        rescue.setVerifiedByAdmin(!simulationMode);

        if (!approved) {
            rescue.setStatus(RescueStatus.REJECTED);
            rescue.setResolvedAt(ZonedDateTime.now(IST));
            rescue.setResolutionMessage(note != null && !note.isBlank() ? note : "Report rejected after verification.");
            Booking booking = rescue.getBooking();
            booking.setStatus(BookingStatus.CONFIRMED);
            booking.setUpdatedAt(ZonedDateTime.now(IST));
            bookingRepository.save(booking);
            return rescueRepository.save(rescue);
        }

        // Verified genuine incident: update original slot & facility reliability counters
        ParkingSlot originalSlot = slotRepository.findByIdForUpdate(rescue.getOriginalSlot().getId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Original slot not found."));
        originalSlot.setStatus(SlotStatus.UNAVAILABLE_PENDING_CHECK);
        slotRepository.save(originalSlot);

        ParkingFacility facility = originalSlot.getFacility();
        facility.setVerifiedFailures(facility.getVerifiedFailures() + 1);
        if (facility.getVerifiedFailures() >= 2) {
            facility.setRepeatedAvailabilityIncidents(facility.getRepeatedAvailabilityIncidents() + 1);
        }
        facilityRepository.save(facility);

        rescue.setStatus(RescueStatus.VERIFIED);
        List<RescueAlternativeDto> alternatives = recommendationService.recommendAlternatives(
                rescue.getBooking(), rescue.isPreferAccessible(), rescue.isPreferCovered());

        if (alternatives.isEmpty()) {
            rescue.setStatus(RescueStatus.NO_ALTERNATIVES);
            rescue.setResolvedAt(ZonedDateTime.now(IST));
            rescue.setResolutionMessage("No compatible replacement parking slots are currently available.");
        } else {
            rescue.setResolutionMessage(alternatives.size() + " eligible replacement slot(s) ranked for reallocation.");
        }

        return rescueRepository.save(rescue);
    }

    public List<RescueAlternativeDto> getAlternatives(Long rescueId) {
        RescueRequest rescue = rescueRepository.findById(rescueId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "ParkRescue request not found."));
        return recommendationService.recommendAlternatives(
                rescue.getBooking(), rescue.isPreferAccessible(), rescue.isPreferCovered());
    }

    /**
     * Atomic ParkRescue booking reallocation.
     * Uses pessimistic write locks on both slots so two customers cannot claim the same slot.
     * If any validation fails, Spring rolls back the entire transaction preserving the original booking.
     */
    @Transactional
    public RescueRequest transferBookingAtomically(Long rescueId, RescueTransferRequest request) {
        RescueRequest rescue = rescueRepository.findById(rescueId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "ParkRescue request not found."));

        if (rescue.getStatus() == RescueStatus.PENDING_VERIFICATION) {
            throw new ApiException(HttpStatus.CONFLICT,
                    "Please verify the parking failure report before executing reallocation.");
        }
        if (rescue.getStatus() != RescueStatus.VERIFIED) {
            throw new ApiException(HttpStatus.CONFLICT,
                    "Rescue request cannot be transferred in status " + rescue.getStatus() + ".");
        }

        Booking booking = rescue.getBooking();
        ParkingSlot originalSlot = slotRepository.findByIdForUpdate(rescue.getOriginalSlot().getId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Original slot missing."));
        ParkingSlot replacementSlot = slotRepository.findByIdForUpdate(request.getReplacementSlotId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Replacement slot not found."));

        // Step 1: Verify replacement slot is genuinely available
        if (replacementSlot.getStatus() != SlotStatus.AVAILABLE) {
            throw new ApiException(HttpStatus.CONFLICT,
                    "Replacement slot " + replacementSlot.getSlotCode() + " is no longer available.");
        }

        // Step 2: Enforce vehicle compatibility and duration coverage
        if (!replacementSlot.getVehicleCategory().canFit(booking.getVehicleCategory())) {
            throw new ApiException(HttpStatus.BAD_REQUEST,
                    "Replacement slot " + replacementSlot.getSlotCode() + " is incompatible with "
                            + booking.getVehicleCategory().getDisplayName() + ".");
        }
        if (replacementSlot.getMaxDurationHours() < booking.getDurationHours()) {
            throw new ApiException(HttpStatus.BAD_REQUEST,
                    "Replacement slot does not cover the requested " + booking.getDurationHours() + "-hour duration.");
        }

        // Step 3: Temporarily hold replacement slot during atomic transfer
        replacementSlot.setStatus(SlotStatus.HELD);
        replacementSlot.setHeldByRescueCode(rescue.getRescueCode());
        replacementSlot.setHeldUntil(ZonedDateTime.now(IST).plusMinutes(2));
        slotRepository.saveAndFlush(replacementSlot);

        // Step 4: Calculate Customer Price Protection
        int originalTotal = booking.getOriginalHourlyRateInr() * booking.getDurationHours();
        int newTotal = replacementSlot.getHourlyRateInr() * booking.getDurationHours();
        int diff = newTotal - originalTotal;
        int compensationCredit = Math.max(0, diff);
        int refundCredit = diff < 0 ? Math.abs(diff) : 0;

        // Step 5: Finalize slot transition (original stays flagged unavailable for check, replacement becomes RESERVED)
        originalSlot.setStatus(SlotStatus.OCCUPIED);
        replacementSlot.setStatus(SlotStatus.RESERVED);
        replacementSlot.setHeldByRescueCode(null);
        replacementSlot.setHeldUntil(null);
        slotRepository.save(originalSlot);
        slotRepository.save(replacementSlot);

        // Step 6: Transfer booking record with price protection credits (never silently charge extra)
        booking.setOriginalSlot(originalSlot);
        booking.setSlot(replacementSlot);
        booking.setFacility(replacementSlot.getFacility());
        booking.setCompensationCreditInr(compensationCredit);
        booking.setRefundCreditInr(refundCredit);
        if (refundCredit > 0) {
            booking.setTotalAmountInr(newTotal);
        }
        booking.setStatus(BookingStatus.REALLOCATED);
        booking.setUpdatedAt(ZonedDateTime.now(IST));
        bookingRepository.save(booking);

        // Step 7: Update original facility recovery metric
        ParkingFacility origFacility = originalSlot.getFacility();
        origFacility.setSuccessfulRecoveries(origFacility.getSuccessfulRecoveries() + 1);
        facilityRepository.save(origFacility);

        // Step 8: Mark rescue request complete
        rescue.setReplacementSlot(replacementSlot);
        rescue.setPriceDifferenceInr(diff);
        rescue.setCompensationCreditInr(compensationCredit);
        rescue.setRefundCreditInr(refundCredit);
        rescue.setStatus(RescueStatus.TRANSFERRED);
        rescue.setResolvedAt(ZonedDateTime.now(IST));
        rescue.setResolutionMessage(SUCCESS_MESSAGE);

        return rescueRepository.save(rescue);
    }

    public List<RescueSummaryDto> getAllRequests() {
        return rescueRepository.findAllByOrderByReportedAtDesc().stream()
                .map(this::toDto)
                .toList();
    }

    public List<RescueSummaryDto> getHistory() {
        return rescueRepository.findByStatusInOrderByReportedAtDesc(List.of(
                        RescueStatus.TRANSFERRED,
                        RescueStatus.REJECTED,
                        RescueStatus.NO_ALTERNATIVES,
                        RescueStatus.FAILED
                )).stream()
                .map(this::toDto)
                .toList();
    }

    public RescueSummaryDto toDto(RescueRequest r) {
        Booking b = r.getBooking();
        ParkingSlot orig = r.getOriginalSlot();
        ParkingSlot repl = r.getReplacementSlot();
        return new RescueSummaryDto(
                r.getId(),
                r.getRescueCode(),
                b.getId(),
                b.getBookingCode(),
                b.getCustomerName(),
                b.getVehicleNumber(),
                b.getVehicleCategory(),
                b.getStatus(),
                orig.getFacility().getId(),
                orig.getFacility().getNameEn(),
                orig.getFacility().getNameKn(),
                orig.getFacility().getLocality(),
                orig.getId(),
                orig.getSlotCode(),
                b.getOriginalHourlyRateInr(),
                b.getDurationHours(),
                repl == null ? null : repl.getId(),
                repl == null ? null : repl.getSlotCode(),
                repl == null ? null : repl.getHourlyRateInr(),
                r.getReason(),
                r.getReason().getLabel(),
                r.getCustomerNotes(),
                r.getStatus(),
                r.isVerifiedByAdmin(),
                r.isSimulationVerified(),
                r.getVerifiedBy(),
                r.getResolutionMessage(),
                r.getPriceDifferenceInr(),
                r.getCompensationCreditInr(),
                r.getRefundCreditInr(),
                r.isPreferAccessible(),
                r.isPreferCovered(),
                r.getReportedAt() == null ? null : r.getReportedAt().toString(),
                r.getVerifiedAt() == null ? null : r.getVerifiedAt().toString(),
                r.getResolvedAt() == null ? null : r.getResolvedAt().toString()
        );
    }
}
