package in.nammablr.parking.dto;

import in.nammablr.parking.model.VehicleCategory;
import jakarta.validation.constraints.*;

public class CreateBookingRequest {

    @NotBlank(message = "Customer name is required")
    @Size(max = 120)
    private String customerName;

    @NotBlank(message = "Customer email is required")
    @Email(message = "Enter a valid email address")
    @Size(max = 120)
    private String customerEmail;

    @NotNull(message = "Facility ID is required")
    private Long facilityId;

    @NotNull(message = "Slot ID is required")
    private Long slotId;

    @NotBlank(message = "Indian vehicle registration number is required (e.g. KA03AB1234)")
    @Pattern(
            regexp = "^[A-Za-z]{2}[-\\s]?[0-9]{1,2}[-\\s]?[A-Za-z]{1,3}[-\\s]?[0-9]{3,4}$",
            message = "Enter a valid Indian vehicle number such as KA03AB1234 or KA-03-AB-1234"
    )
    private String vehicleNumber;

    @NotNull(message = "Vehicle category is required")
    private VehicleCategory vehicleCategory;

    /** ISO-8601 date-time string or local yyyy-MM-ddTHH:mm assumed in Asia/Kolkata */
    @NotBlank(message = "Entry time is required")
    private String entryTime;

    @NotNull(message = "Duration in hours is required")
    @Min(value = 1, message = "Minimum parking duration is 1 hour")
    @Max(value = 24, message = "Maximum parking duration is 24 hours")
    private Integer durationHours;

    public String getCustomerName() { return customerName; }
    public void setCustomerName(String customerName) { this.customerName = customerName; }

    public String getCustomerEmail() { return customerEmail; }
    public void setCustomerEmail(String customerEmail) { this.customerEmail = customerEmail; }

    public Long getFacilityId() { return facilityId; }
    public void setFacilityId(Long facilityId) { this.facilityId = facilityId; }

    public Long getSlotId() { return slotId; }
    public void setSlotId(Long slotId) { this.slotId = slotId; }

    public String getVehicleNumber() { return vehicleNumber; }
    public void setVehicleNumber(String vehicleNumber) { this.vehicleNumber = vehicleNumber; }

    public VehicleCategory getVehicleCategory() { return vehicleCategory; }
    public void setVehicleCategory(VehicleCategory vehicleCategory) { this.vehicleCategory = vehicleCategory; }

    public String getEntryTime() { return entryTime; }
    public void setEntryTime(String entryTime) { this.entryTime = entryTime; }

    public Integer getDurationHours() { return durationHours; }
    public void setDurationHours(Integer durationHours) { this.durationHours = durationHours; }
}
