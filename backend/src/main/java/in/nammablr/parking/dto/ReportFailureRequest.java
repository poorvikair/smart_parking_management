package in.nammablr.parking.dto;

import in.nammablr.parking.model.RescueReason;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public class ReportFailureRequest {

    @NotNull(message = "Booking ID is required")
    private Long bookingId;

    @NotNull(message = "Failure reason is required")
    private RescueReason reason;

    @Size(max = 400)
    private String customerNotes;

    private boolean confirmedByCustomer = true;
    private boolean preferAccessible = false;
    private boolean preferCovered = false;

    public Long getBookingId() { return bookingId; }
    public void setBookingId(Long bookingId) { this.bookingId = bookingId; }

    public RescueReason getReason() { return reason; }
    public void setReason(RescueReason reason) { this.reason = reason; }

    public String getCustomerNotes() { return customerNotes; }
    public void setCustomerNotes(String customerNotes) { this.customerNotes = customerNotes; }

    public boolean isConfirmedByCustomer() { return confirmedByCustomer; }
    public void setConfirmedByCustomer(boolean confirmedByCustomer) { this.confirmedByCustomer = confirmedByCustomer; }

    public boolean isPreferAccessible() { return preferAccessible; }
    public void setPreferAccessible(boolean preferAccessible) { this.preferAccessible = preferAccessible; }

    public boolean isPreferCovered() { return preferCovered; }
    public void setPreferCovered(boolean preferCovered) { this.preferCovered = preferCovered; }
}
