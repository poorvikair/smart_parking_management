package in.nammablr.parking.service;

import in.nammablr.parking.dto.ReliabilityReportDto;
import in.nammablr.parking.dto.RescueAlternativeDto;
import in.nammablr.parking.model.Booking;
import in.nammablr.parking.model.BookingStatus;
import in.nammablr.parking.model.ParkingSlot;
import in.nammablr.parking.model.SlotStatus;
import in.nammablr.parking.repository.BookingRepository;
import in.nammablr.parking.repository.ParkingSlotRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

/**
 * Intelligent ParkRescue Replacement Slot Recommendation Algorithm.
 * Filters out unavailable/incompatible slots and scores eligible alternatives using
 * transparent configurable weights: Distance, Price Protection, Availability, Reliability, Accessibility.
 */
@Service
public class ParkingRecommendationService {

    private static final List<BookingStatus> ACTIVE_STATUSES = List.of(
            BookingStatus.CONFIRMED,
            BookingStatus.CHECKED_IN,
            BookingStatus.RESCUE_PENDING
    );

    private final ParkingSlotRepository slotRepository;
    private final BookingRepository bookingRepository;
    private final ParkingReliabilityService reliabilityService;

    private final int distanceWeight;
    private final int priceWeight;
    private final int availabilityWeight;
    private final int reliabilityWeight;
    private final int accessibilityWeight;

    public ParkingRecommendationService(
            ParkingSlotRepository slotRepository,
            BookingRepository bookingRepository,
            ParkingReliabilityService reliabilityService,
            @Value("${parkrescue.weights.distance:30}") int distanceWeight,
            @Value("${parkrescue.weights.price:25}") int priceWeight,
            @Value("${parkrescue.weights.availability:20}") int availabilityWeight,
            @Value("${parkrescue.weights.reliability:15}") int reliabilityWeight,
            @Value("${parkrescue.weights.accessibility:10}") int accessibilityWeight
    ) {
        this.slotRepository = slotRepository;
        this.bookingRepository = bookingRepository;
        this.reliabilityService = reliabilityService;
        this.distanceWeight = distanceWeight;
        this.priceWeight = priceWeight;
        this.availabilityWeight = availabilityWeight;
        this.reliabilityWeight = reliabilityWeight;
        this.accessibilityWeight = accessibilityWeight;
    }

    public List<RescueAlternativeDto> recommendAlternatives(
            Booking failedBooking,
            boolean preferAccessible,
            boolean preferCovered
    ) {
        ParkingSlot originalSlot = failedBooking.getSlot();
        int originalRate = failedBooking.getOriginalHourlyRateInr();
        int duration = failedBooking.getDurationHours();

        List<ParkingSlot> candidates = slotRepository.findByStatusOrderByDistanceFromHubMetersAsc(SlotStatus.AVAILABLE);
        List<RescueAlternativeDto> ranked = new ArrayList<>();

        for (ParkingSlot candidate : candidates) {
            // 1. Reject original slot itself or inactive facilities
            if (candidate.getId().equals(originalSlot.getId())) continue;
            if (!candidate.getFacility().isActive()) continue;

            // 2. Hard vehicle compatibility constraint
            if (!candidate.getVehicleCategory().canFit(failedBooking.getVehicleCategory())) continue;

            // 3. Hard parking duration coverage constraint
            if (candidate.getMaxDurationHours() < duration) continue;

            // 4. Hard overlapping reservation check
            boolean hasConflict = bookingRepository.existsOverlappingBooking(
                    candidate.getId(), ACTIVE_STATUSES, failedBooking.getEntryTime(), failedBooking.getExitTime());
            if (hasConflict) continue;

            // Distance computation (same facility uses delta meters; cross-facility uses Haversine distance)
            int distanceMeters = computeDistanceMeters(originalSlot, candidate);

            // Transparent factor scores
            int distScore = computeDistanceScore(distanceMeters);
            int priceDiff = (candidate.getHourlyRateInr() - originalRate) * duration;
            int compensationCredit = Math.max(0, priceDiff); // Simulated coverage so customer never pays extra silently
            int refundCredit = priceDiff < 0 ? Math.abs(priceDiff) : 0;
            int priceScore = computePriceScore(candidate.getHourlyRateInr(), originalRate);

            // Genuinely available and free of holds/conflicts earns full availability weight
            int availScore = availabilityWeight;

            ReliabilityReportDto rel = reliabilityService.calculateReport(candidate.getFacility());
            int relScore = rel.score() == null
                    ? Math.round(reliabilityWeight * 0.5f) // neutral baseline when Insufficient data
                    : (int) Math.round((rel.score() / 100.0) * reliabilityWeight);

            int accessScore = computeAccessibilityScore(candidate, preferAccessible, preferCovered);
            int totalScore = Math.min(100, distScore + priceScore + availScore + relScore + accessScore);

            String explanation = String.format(
                    "Distance %dm (%d/%d) · Rate ₹%d/hr vs ₹%d/hr (%d/%d) · Verified Open (%d/%d) · Reliability %s (%d/%d) · Access/Cover (%d/%d)",
                    distanceMeters, distScore, distanceWeight,
                    candidate.getHourlyRateInr(), originalRate, priceScore, priceWeight,
                    availScore, availabilityWeight,
                    rel.score() == null ? "N/A" : rel.score() + "/100", relScore, reliabilityWeight,
                    accessScore, accessibilityWeight
            );

            ranked.add(new RescueAlternativeDto(
                    candidate.getId(),
                    candidate.getSlotCode(),
                    candidate.getFacility().getId(),
                    candidate.getFacility().getNameEn(),
                    candidate.getFacility().getNameKn(),
                    candidate.getFacility().getLocality(),
                    candidate.getFloor(),
                    candidate.getVehicleCategory(),
                    distanceMeters,
                    candidate.getHourlyRateInr(),
                    originalRate,
                    duration,
                    priceDiff,
                    compensationCredit,
                    refundCredit,
                    0, // Price Protection guarantees ₹0 silent extra charge in demo flow
                    candidate.isAccessibleBay(),
                    candidate.isEvCharger(),
                    candidate.isCoveredBay(),
                    rel.score(),
                    rel.label(),
                    totalScore,
                    distScore,
                    priceScore,
                    availScore,
                    relScore,
                    accessScore,
                    explanation
            ));
        }

        // Highest total score first; tie-break by lower rate then shorter distance
        ranked.sort(Comparator
                .comparingInt(RescueAlternativeDto::totalScore).reversed()
                .thenComparingInt(RescueAlternativeDto::hourlyRateInr)
                .thenComparingInt(RescueAlternativeDto::distanceMeters));

        return ranked;
    }

    private int computeDistanceMeters(ParkingSlot origin, ParkingSlot candidate) {
        if (origin.getFacility().getId().equals(candidate.getFacility().getId())) {
            int raw = Math.abs(candidate.getDistanceFromHubMeters() - origin.getDistanceFromHubMeters());
            return raw == 0 ? candidate.getDistanceFromHubMeters() : candidate.getDistanceFromHubMeters();
        }
        return haversineMeters(
                origin.getFacility().getLatitude(), origin.getFacility().getLongitude(),
                candidate.getFacility().getLatitude(), candidate.getFacility().getLongitude()
        );
    }

    private int computeDistanceScore(int distanceMeters) {
        if (distanceMeters <= 120) return distanceWeight;
        if (distanceMeters <= 300) return (int) Math.round(distanceWeight * 0.85);
        if (distanceMeters <= 500) return (int) Math.round(distanceWeight * 0.65);
        if (distanceMeters <= 1500) return (int) Math.round(distanceWeight * 0.40);
        return (int) Math.round(distanceWeight * 0.15);
    }

    private int computePriceScore(int candidateRate, int originalRate) {
        if (candidateRate < originalRate) return priceWeight; // cheaper is best
        if (candidateRate == originalRate) return (int) Math.round(priceWeight * 0.90);
        int extra = candidateRate - originalRate;
        double penaltyRatio = Math.min(1.0, extra / 30.0);
        return (int) Math.round(priceWeight * (0.75 - penaltyRatio * 0.50));
    }

    private int computeAccessibilityScore(ParkingSlot slot, boolean preferAccessible, boolean preferCovered) {
        int score = 0;
        int half = accessibilityWeight / 2;
        if (slot.isAccessibleBay() || !preferAccessible) score += half;
        if (slot.isCoveredBay() || !preferCovered) score += (accessibilityWeight - half);
        return score;
    }

    private int haversineMeters(double lat1, double lon1, double lat2, double lon2) {
        final double R = 6371000.0;
        double dLat = Math.toRadians(lat2 - lat1);
        double dLon = Math.toRadians(lon2 - lon1);
        double a = Math.sin(dLat / 2) * Math.sin(dLat / 2)
                + Math.cos(Math.toRadians(lat1)) * Math.cos(Math.toRadians(lat2))
                * Math.sin(dLon / 2) * Math.sin(dLon / 2);
        return (int) Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
    }
}
