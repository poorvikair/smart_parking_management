package in.nammablr.parking.dto;

public record ReliabilityReportDto(
        Long facilityId,
        String facilityNameEn,
        String facilityNameKn,
        String locality,
        int completedReservations,
        int verifiedFailures,
        int successfulRecoveries,
        int repeatedAvailabilityIncidents,
        Integer score,
        String label,
        String formulaExplanation
) {}
