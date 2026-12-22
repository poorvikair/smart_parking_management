package in.nammablr.parking.model;

import jakarta.persistence.*;
import java.time.ZoneId;
import java.time.ZonedDateTime;

@Entity
@Table(name = "rescue_requests")
public class RescueRequest {

    public static final ZoneId IST_ZONE = ZoneId.of("Asia/Kolkata");

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true, length = 32)
    private String rescueCode;

    @ManyToOne(fetch = FetchType.EAGER, optional = false)
    @JoinColumn(name = "booking_id", nullable = false)
    private Booking booking;

    @ManyToOne(fetch = FetchType.EAGER, optional = false)
    @JoinColumn(name = "original_slot_id", nullable = false)
    private ParkingSlot originalSlot;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "replacement_slot_id")
    private ParkingSlot replacementSlot;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 40)
    private RescueReason reason;

    @Column(length = 400)
    private String customerNotes;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    private RescueStatus status = RescueStatus.PENDING_VERIFICATION;

    @Column(nullable = false)
    private boolean verifiedByAdmin = false;

    @Column(nullable = false)
    private boolean simulationVerified = false;

    @Column(length = 120)
    private String verifiedBy;

    @Column(length = 300)
    private String resolutionMessage;

    @Column(nullable = false)
    private int priceDifferenceInr = 0;

    @Column(nullable = false)
    private int compensationCreditInr = 0;

    @Column(nullable = false)
    private int refundCreditInr = 0;

    @Column(nullable = false)
    private boolean preferAccessible = false;

    @Column(nullable = false)
    private boolean preferCovered = false;

    @Column(nullable = false)
    private ZonedDateTime reportedAt;

    private ZonedDateTime verifiedAt;
    private ZonedDateTime resolvedAt;

    public RescueRequest() {
        this.reportedAt = ZonedDateTime.now(IST_ZONE);
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public String getRescueCode() { return rescueCode; }
    public void setRescueCode(String rescueCode) { this.rescueCode = rescueCode; }

    public Booking getBooking() { return booking; }
    public void setBooking(Booking booking) { this.booking = booking; }

    public ParkingSlot getOriginalSlot() { return originalSlot; }
    public void setOriginalSlot(ParkingSlot originalSlot) { this.originalSlot = originalSlot; }

    public ParkingSlot getReplacementSlot() { return replacementSlot; }
    public void setReplacementSlot(ParkingSlot replacementSlot) { this.replacementSlot = replacementSlot; }

    public RescueReason getReason() { return reason; }
    public void setReason(RescueReason reason) { this.reason = reason; }

    public String getCustomerNotes() { return customerNotes; }
    public void setCustomerNotes(String customerNotes) { this.customerNotes = customerNotes; }

    public RescueStatus getStatus() { return status; }
    public void setStatus(RescueStatus status) { this.status = status; }

    public boolean isVerifiedByAdmin() { return verifiedByAdmin; }
    public void setVerifiedByAdmin(boolean verifiedByAdmin) { this.verifiedByAdmin = verifiedByAdmin; }

    public boolean isSimulationVerified() { return simulationVerified; }
    public void setSimulationVerified(boolean simulationVerified) { this.simulationVerified = simulationVerified; }

    public String getVerifiedBy() { return verifiedBy; }
    public void setVerifiedBy(String verifiedBy) { this.verifiedBy = verifiedBy; }

    public String getResolutionMessage() { return resolutionMessage; }
    public void setResolutionMessage(String resolutionMessage) { this.resolutionMessage = resolutionMessage; }

    public int getPriceDifferenceInr() { return priceDifferenceInr; }
    public void setPriceDifferenceInr(int priceDifferenceInr) { this.priceDifferenceInr = priceDifferenceInr; }

    public int getCompensationCreditInr() { return compensationCreditInr; }
    public void setCompensationCreditInr(int compensationCreditInr) { this.compensationCreditInr = compensationCreditInr; }

    public int getRefundCreditInr() { return refundCreditInr; }
    public void setRefundCreditInr(int refundCreditInr) { this.refundCreditInr = refundCreditInr; }

    public boolean isPreferAccessible() { return preferAccessible; }
    public void setPreferAccessible(boolean preferAccessible) { this.preferAccessible = preferAccessible; }

    public boolean isPreferCovered() { return preferCovered; }
    public void setPreferCovered(boolean preferCovered) { this.preferCovered = preferCovered; }

    public ZonedDateTime getReportedAt() { return reportedAt; }
    public void setReportedAt(ZonedDateTime reportedAt) { this.reportedAt = reportedAt; }

    public ZonedDateTime getVerifiedAt() { return verifiedAt; }
    public void setVerifiedAt(ZonedDateTime verifiedAt) { this.verifiedAt = verifiedAt; }

    public ZonedDateTime getResolvedAt() { return resolvedAt; }
    public void setResolvedAt(ZonedDateTime resolvedAt) { this.resolvedAt = resolvedAt; }
}
