package in.nammablr.parking.model;

import jakarta.persistence.*;
import java.time.ZonedDateTime;

@Entity
@Table(
    name = "parking_slots",
    uniqueConstraints = @UniqueConstraint(columnNames = {"facility_id", "slot_code"})
)
public class ParkingSlot {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.EAGER, optional = false)
    @JoinColumn(name = "facility_id", nullable = false)
    private ParkingFacility facility;

    @Column(name = "slot_code", nullable = false, length = 20)
    private String slotCode;

    @Column(nullable = false, length = 30)
    private String floor;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 25)
    private VehicleCategory vehicleCategory;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 35)
    private SlotStatus status = SlotStatus.AVAILABLE;

    @Column(nullable = false)
    private int hourlyRateInr;

    @Column(nullable = false)
    private int distanceFromHubMeters;

    @Column(nullable = false)
    private int maxDurationHours = 24;

    @Column(nullable = false)
    private boolean accessibleBay = false;

    @Column(nullable = false)
    private boolean evCharger = false;

    @Column(nullable = false)
    private boolean coveredBay = true;

    @Column(length = 40)
    private String heldByRescueCode;

    private ZonedDateTime heldUntil;

    @Version
    private Long version;

    public ParkingSlot() {}

    public ParkingSlot(
            ParkingFacility facility,
            String slotCode,
            String floor,
            VehicleCategory vehicleCategory,
            SlotStatus status,
            int hourlyRateInr,
            int distanceFromHubMeters,
            int maxDurationHours,
            boolean accessibleBay,
            boolean evCharger,
            boolean coveredBay
    ) {
        this.facility = facility;
        this.slotCode = slotCode;
        this.floor = floor;
        this.vehicleCategory = vehicleCategory;
        this.status = status;
        this.hourlyRateInr = hourlyRateInr;
        this.distanceFromHubMeters = distanceFromHubMeters;
        this.maxDurationHours = maxDurationHours;
        this.accessibleBay = accessibleBay;
        this.evCharger = evCharger;
        this.coveredBay = coveredBay;
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public ParkingFacility getFacility() { return facility; }
    public void setFacility(ParkingFacility facility) { this.facility = facility; }

    public String getSlotCode() { return slotCode; }
    public void setSlotCode(String slotCode) { this.slotCode = slotCode; }

    public String getFloor() { return floor; }
    public void setFloor(String floor) { this.floor = floor; }

    public VehicleCategory getVehicleCategory() { return vehicleCategory; }
    public void setVehicleCategory(VehicleCategory vehicleCategory) { this.vehicleCategory = vehicleCategory; }

    public SlotStatus getStatus() { return status; }
    public void setStatus(SlotStatus status) { this.status = status; }

    public int getHourlyRateInr() { return hourlyRateInr; }
    public void setHourlyRateInr(int hourlyRateInr) { this.hourlyRateInr = hourlyRateInr; }

    public int getDistanceFromHubMeters() { return distanceFromHubMeters; }
    public void setDistanceFromHubMeters(int distanceFromHubMeters) { this.distanceFromHubMeters = distanceFromHubMeters; }

    public int getMaxDurationHours() { return maxDurationHours; }
    public void setMaxDurationHours(int maxDurationHours) { this.maxDurationHours = maxDurationHours; }

    public boolean isAccessibleBay() { return accessibleBay; }
    public void setAccessibleBay(boolean accessibleBay) { this.accessibleBay = accessibleBay; }

    public boolean isEvCharger() { return evCharger; }
    public void setEvCharger(boolean evCharger) { this.evCharger = evCharger; }

    public boolean isCoveredBay() { return coveredBay; }
    public void setCoveredBay(boolean coveredBay) { this.coveredBay = coveredBay; }

    public String getHeldByRescueCode() { return heldByRescueCode; }
    public void setHeldByRescueCode(String heldByRescueCode) { this.heldByRescueCode = heldByRescueCode; }

    public ZonedDateTime getHeldUntil() { return heldUntil; }
    public void setHeldUntil(ZonedDateTime heldUntil) { this.heldUntil = heldUntil; }

    public Long getVersion() { return version; }
    public void setVersion(Long version) { this.version = version; }
}
