package in.nammablr.parking.dto;

import in.nammablr.parking.model.VehicleCategory;

public record RescueAlternativeDto(
        Long slotId,
        String slotCode,
        Long facilityId,
        String facilityNameEn,
        String facilityNameKn,
        String locality,
        String floor,
        VehicleCategory vehicleCategory,
        int distanceMeters,
        int hourlyRateInr,
        int originalHourlyRateInr,
        int durationHours,
        int priceDifferenceInr,
        int compensationCreditInr,
        int refundCreditInr,
        int customerPayableDeltaInr,
        boolean accessibleBay,
        boolean evCharger,
        boolean coveredBay,
        Integer facilityReliabilityScore,
        String facilityReliabilityLabel,
        int totalScore,
        int distanceScore,
        int priceScore,
        int availabilityScore,
        int reliabilityScore,
        int accessibilityScore,
        String explanation
) {}
