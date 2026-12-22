package in.nammablr.parking.model;

import jakarta.persistence.*;
import java.time.ZoneId;
import java.time.ZonedDateTime;

@Entity
@Table(name = "bookings")
public class Booking {

    public static final ZoneId IST_ZONE = ZoneId.of("Asia/Kolkata");

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true, length = 32)
    private String bookingCode;

    @Column(nullable = false, length = 120)
    private String customerName;

    @Column(nullable = false, length = 120)
    private String customerEmail;

    @ManyToOne(fetch = FetchType.EAGER, optional = false)
    @JoinColumn(name = "facility_id", nullable = false)
    private ParkingFacility facility;

    @ManyToOne(fetch = FetchType.EAGER, optional = false)
    @JoinColumn(name = "slot_id", nullable = false)
    private ParkingSlot slot;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "original_slot_id")
    private ParkingSlot originalSlot;

    @Column(nullable = false, length = 20)
    private String vehicleNumber;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 25)
    private VehicleCategory vehicleCategory;

    @Column(nullable = false)
    private ZonedDateTime entryTime;

    @Column(nullable = false)
    private ZonedDateTime exitTime;

    @Column(nullable = false)
    private int durationHours;

    @Column(nullable = false)
    private int originalHourlyRateInr;

    @Column(nullable = false)
    private int totalAmountInr;

    // Customer Price Protection adjustments (simulated demonstration credits/refunds)
    @Column(nullable = false)
    private int compensationCreditInr = 0;

    @Column(nullable = false)
    private int refundCreditInr = 0;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 25)
    private BookingStatus status = BookingStatus.CONFIRMED;

    @Column(nullable = false)
    private ZonedDateTime createdAt;

    @Column(nullable = false)
    private ZonedDateTime updatedAt;

    @Version
    private Long version;

    public Booking() {
        ZonedDateTime now = ZonedDateTime.now(IST_ZONE);
        this.createdAt = now;
        this.updatedAt = now;
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public String getBookingCode() { return bookingCode; }
    public void setBookingCode(String bookingCode) { this.bookingCode = bookingCode; }

    public String getCustomerName() { return customerName; }
    public void setCustomerName(String customerName) { this.customerName = customerName; }

    public String getCustomerEmail() { return customerEmail; }
    public void setCustomerEmail(String customerEmail) { this.customerEmail = customerEmail; }

    public ParkingFacility getFacility() { return facility; }
    public void setFacility(ParkingFacility facility) { this.facility = facility; }

    public ParkingSlot getSlot() { return slot; }
    public void setSlot(ParkingSlot slot) { this.slot = slot; }

    public ParkingSlot getOriginalSlot() { return originalSlot; }
    public void setOriginalSlot(ParkingSlot originalSlot) { this.originalSlot = originalSlot; }

    public String getVehicleNumber() { return vehicleNumber; }
    public void setVehicleNumber(String vehicleNumber) { this.vehicleNumber = vehicleNumber; }

    public VehicleCategory getVehicleCategory() { return vehicleCategory; }
    public void setVehicleCategory(VehicleCategory vehicleCategory) { this.vehicleCategory = vehicleCategory; }

    public ZonedDateTime getEntryTime() { return entryTime; }
    public void setEntryTime(ZonedDateTime entryTime) { this.entryTime = entryTime; }

    public ZonedDateTime getExitTime() { return exitTime; }
    public void setExitTime(ZonedDateTime exitTime) { this.exitTime = exitTime; }

    public int getDurationHours() { return durationHours; }
    public void setDurationHours(int durationHours) { this.durationHours = durationHours; }

    public int getOriginalHourlyRateInr() { return originalHourlyRateInr; }
    public void setOriginalHourlyRateInr(int originalHourlyRateInr) { this.originalHourlyRateInr = originalHourlyRateInr; }

    public int getTotalAmountInr() { return totalAmountInr; }
    public void setTotalAmountInr(int totalAmountInr) { this.totalAmountInr = totalAmountInr; }

    public int getCompensationCreditInr() { return compensationCreditInr; }
    public void setCompensationCreditInr(int compensationCreditInr) { this.compensationCreditInr = compensationCreditInr; }

    public int getRefundCreditInr() { return refundCreditInr; }
    public void setRefundCreditInr(int refundCreditInr) { this.refundCreditInr = refundCreditInr; }

    public BookingStatus getStatus() { return status; }
    public void setStatus(BookingStatus status) { this.status = status; }

    public ZonedDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(ZonedDateTime createdAt) { this.createdAt = createdAt; }

    public ZonedDateTime getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(ZonedDateTime updatedAt) { this.updatedAt = updatedAt; }

    public Long getVersion() { return version; }
    public void setVersion(Long version) { this.version = version; }
}
