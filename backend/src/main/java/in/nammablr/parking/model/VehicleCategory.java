package in.nammablr.parking.model;

public enum VehicleCategory {
    TWO_WHEELER("Two-wheeler"),
    HATCHBACK("Hatchback"),
    SEDAN("Sedan"),
    SUV("SUV"),
    ELECTRIC_VEHICLE("Electric vehicle");

    private final String displayName;

    VehicleCategory(String displayName) {
        this.displayName = displayName;
    }

    public String getDisplayName() {
        return displayName;
    }

    /**
     * Checks whether a slot designed for `slotCapacityCategory` can safely fit `requestedCategory`.
     */
    public boolean canFit(VehicleCategory requestedCategory) {
        if (requestedCategory == null) return false;
        if (this == requestedCategory) return true;
        // Larger four-wheeler slots can fit smaller cars; EV slots prioritize EVs
        return switch (this) {
            case SUV -> requestedCategory == HATCHBACK || requestedCategory == SEDAN || requestedCategory == SUV;
            case SEDAN -> requestedCategory == HATCHBACK || requestedCategory == SEDAN;
            case ELECTRIC_VEHICLE -> requestedCategory == ELECTRIC_VEHICLE;
            case HATCHBACK -> requestedCategory == HATCHBACK;
            case TWO_WHEELER -> requestedCategory == TWO_WHEELER;
        };
    }
}
