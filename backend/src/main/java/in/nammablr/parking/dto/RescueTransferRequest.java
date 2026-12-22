package in.nammablr.parking.dto;

import jakarta.validation.constraints.NotNull;

public class RescueTransferRequest {

    @NotNull(message = "Replacement slot ID is required")
    private Long replacementSlotId;

    /** Explicit consent required if any extra fee were ever requested (always protected in demo mode) */
    private boolean acceptPriceDifference = false;

    public Long getReplacementSlotId() { return replacementSlotId; }
    public void setReplacementSlotId(Long replacementSlotId) { this.replacementSlotId = replacementSlotId; }

    public boolean isAcceptPriceDifference() { return acceptPriceDifference; }
    public void setAcceptPriceDifference(boolean acceptPriceDifference) { this.acceptPriceDifference = acceptPriceDifference; }
}
