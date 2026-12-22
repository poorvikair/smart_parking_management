package in.nammablr.parking.service;

import in.nammablr.parking.dto.ReliabilityReportDto;
import in.nammablr.parking.model.ParkingFacility;
import in.nammablr.parking.repository.ParkingFacilityRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.util.List;

/**
 * Computes the transparent Parking Reliability Index (0 - 100) from recorded system events.
 * Facilities below `minHistoryThreshold` resolved bookings explicitly report "Insufficient data".
 */
@Service
public class ParkingReliabilityService {

    private final ParkingFacilityRepository facilityRepository;
    private final int minHistoryThreshold;

    public ParkingReliabilityService(
            ParkingFacilityRepository facilityRepository,
            @Value("${parkrescue.reliability.min-history:5}") int minHistoryThreshold
    ) {
        this.facilityRepository = facilityRepository;
        this.minHistoryThreshold = minHistoryThreshold;
    }

    public List<ReliabilityReportDto> getAllFacilityReports() {
        return facilityRepository.findByActiveTrueOrderByLocalityAsc()
                .stream()
                .map(this::calculateReport)
                .toList();
    }

    public ReliabilityReportDto calculateReport(ParkingFacility facility) {
        int completed = Math.max(0, facility.getCompletedReservations());
        int failures = Math.max(0, facility.getVerifiedFailures());
        int recoveries = Math.min(failures, Math.max(0, facility.getSuccessfulRecoveries()));
        int repeated = Math.max(0, facility.getRepeatedAvailabilityIncidents());

        int totalObserved = completed + failures;
        if (totalObserved < minHistoryThreshold) {
            return new ReliabilityReportDto(
                    facility.getId(),
                    facility.getNameEn(),
                    facility.getNameKn(),
                    facility.getLocality(),
                    completed,
                    failures,
                    recoveries,
                    repeated,
                    null,
                    "Insufficient data",
                    "Requires at least " + minHistoryThreshold + " recorded bookings/incidents (currently " + totalObserved + ")."
            );
        }

        // Transparent formula:
        // Base fulfilment ratio (0-80 pts) + Recovery effectiveness (0-20 pts) - Repeated incident penalty (up to 25 pts)
        double fulfilmentRatio = (double) completed / totalObserved;
        double baseScore = fulfilmentRatio * 80.0;

        double recoveryRate = failures == 0 ? 1.0 : (double) recoveries / failures;
        double recoveryBonus = recoveryRate * 20.0;

        double repeatedPenalty = Math.min(25.0, repeated * 5.0);
        int finalScore = (int) Math.round(Math.max(0.0, Math.min(100.0, baseScore + recoveryBonus - repeatedPenalty)));

        String label = finalScore >= 85 ? "High Reliability"
                : finalScore >= 65 ? "Moderate Reliability"
                : "Needs Attention";

        String explanation = String.format(
                "Fulfilment %.0f%% (%.1f/80) + Recovery %.0f%% (%.1f/20) - Repeated incidents penalty (%.0f) = %d/100",
                fulfilmentRatio * 100.0, baseScore,
                recoveryRate * 100.0, recoveryBonus,
                repeatedPenalty, finalScore
        );

        return new ReliabilityReportDto(
                facility.getId(),
                facility.getNameEn(),
                facility.getNameKn(),
                facility.getLocality(),
                completed,
                failures,
                recoveries,
                repeated,
                finalScore,
                label,
                explanation
        );
    }
}
