package in.nammablr.parking.model;

public enum RescueReason {
    RESERVED_SLOT_OCCUPIED("Reserved slot occupied"),
    PARKING_AREA_CLOSED("Parking area temporarily closed"),
    SLOT_INACCESSIBLE("Slot inaccessible"),
    OTHER_ISSUE("Other parking-related issue");

    private final String label;

    RescueReason(String label) {
        this.label = label;
    }

    public String getLabel() {
        return label;
    }
}
