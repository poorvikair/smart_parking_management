package in.nammablr.parking.model;

import jakarta.persistence.*;

@Entity
@Table(name = "parking_facilities")
public class ParkingFacility {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true, length = 80)
    private String slug;

    @Column(nullable = false, length = 140)
    private String nameEn;

    @Column(nullable = false, length = 160)
    private String nameKn;

    @Column(nullable = false, length = 80)
    private String locality;

    @Column(nullable = false, length = 220)
    private String addressEn;

    @Column(nullable = false, length = 240)
    private String addressKn;

    @Column(nullable = false)
    private double latitude;

    @Column(nullable = false)
    private double longitude;

    @Column(nullable = false)
    private int baseTwoWheelerRateInr;

    @Column(nullable = false)
    private int baseFourWheelerRateInr;

    @Column(nullable = false)
    private boolean wheelChairAccessible = true;

    @Column(nullable = false)
    private boolean evChargingAvailable = false;

    @Column(nullable = false)
    private boolean coveredFacility = true;

    @Column(nullable = false, length = 40)
    private String operatingHours = "06:00 - 23:00 IST";

    // Recorded operational metrics used by ParkingReliabilityService (transparent calculation)
    @Column(nullable = false)
    private int completedReservations = 0;

    @Column(nullable = false)
    private int verifiedFailures = 0;

    @Column(nullable = false)
    private int successfulRecoveries = 0;

    @Column(nullable = false)
    private int repeatedAvailabilityIncidents = 0;

    @Column(nullable = false)
    private boolean demonstrationData = true;

    @Column(nullable = false)
    private boolean active = true;

    public ParkingFacility() {}

    public ParkingFacility(
            String slug,
            String nameEn,
            String nameKn,
            String locality,
            String addressEn,
            String addressKn,
            double latitude,
            double longitude,
            int baseTwoWheelerRateInr,
            int baseFourWheelerRateInr,
            boolean wheelChairAccessible,
            boolean evChargingAvailable,
            boolean coveredFacility,
            String operatingHours,
            int completedReservations,
            int verifiedFailures,
            int successfulRecoveries,
            int repeatedAvailabilityIncidents
    ) {
        this.slug = slug;
        this.nameEn = nameEn;
        this.nameKn = nameKn;
        this.locality = locality;
        this.addressEn = addressEn;
        this.addressKn = addressKn;
        this.latitude = latitude;
        this.longitude = longitude;
        this.baseTwoWheelerRateInr = baseTwoWheelerRateInr;
        this.baseFourWheelerRateInr = baseFourWheelerRateInr;
        this.wheelChairAccessible = wheelChairAccessible;
        this.evChargingAvailable = evChargingAvailable;
        this.coveredFacility = coveredFacility;
        this.operatingHours = operatingHours;
        this.completedReservations = completedReservations;
        this.verifiedFailures = verifiedFailures;
        this.successfulRecoveries = successfulRecoveries;
        this.repeatedAvailabilityIncidents = repeatedAvailabilityIncidents;
        this.demonstrationData = true;
        this.active = true;
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public String getSlug() { return slug; }
    public void setSlug(String slug) { this.slug = slug; }

    public String getNameEn() { return nameEn; }
    public void setNameEn(String nameEn) { this.nameEn = nameEn; }

    public String getNameKn() { return nameKn; }
    public void setNameKn(String nameKn) { this.nameKn = nameKn; }

    public String getLocality() { return locality; }
    public void setLocality(String locality) { this.locality = locality; }

    public String getAddressEn() { return addressEn; }
    public void setAddressEn(String addressEn) { this.addressEn = addressEn; }

    public String getAddressKn() { return addressKn; }
    public void setAddressKn(String addressKn) { this.addressKn = addressKn; }

    public double getLatitude() { return latitude; }
    public void setLatitude(double latitude) { this.latitude = latitude; }

    public double getLongitude() { return longitude; }
    public void setLongitude(double longitude) { this.longitude = longitude; }

    public int getBaseTwoWheelerRateInr() { return baseTwoWheelerRateInr; }
    public void setBaseTwoWheelerRateInr(int baseTwoWheelerRateInr) { this.baseTwoWheelerRateInr = baseTwoWheelerRateInr; }

    public int getBaseFourWheelerRateInr() { return baseFourWheelerRateInr; }
    public void setBaseFourWheelerRateInr(int baseFourWheelerRateInr) { this.baseFourWheelerRateInr = baseFourWheelerRateInr; }

    public boolean isWheelChairAccessible() { return wheelChairAccessible; }
    public void setWheelChairAccessible(boolean wheelChairAccessible) { this.wheelChairAccessible = wheelChairAccessible; }

    public boolean isEvChargingAvailable() { return evChargingAvailable; }
    public void setEvChargingAvailable(boolean evChargingAvailable) { this.evChargingAvailable = evChargingAvailable; }

    public boolean isCoveredFacility() { return coveredFacility; }
    public void setCoveredFacility(boolean coveredFacility) { this.coveredFacility = coveredFacility; }

    public String getOperatingHours() { return operatingHours; }
    public void setOperatingHours(String operatingHours) { this.operatingHours = operatingHours; }

    public int getCompletedReservations() { return completedReservations; }
    public void setCompletedReservations(int completedReservations) { this.completedReservations = completedReservations; }

    public int getVerifiedFailures() { return verifiedFailures; }
    public void setVerifiedFailures(int verifiedFailures) { this.verifiedFailures = verifiedFailures; }

    public int getSuccessfulRecoveries() { return successfulRecoveries; }
    public void setSuccessfulRecoveries(int successfulRecoveries) { this.successfulRecoveries = successfulRecoveries; }

    public int getRepeatedAvailabilityIncidents() { return repeatedAvailabilityIncidents; }
    public void setRepeatedAvailabilityIncidents(int repeatedAvailabilityIncidents) { this.repeatedAvailabilityIncidents = repeatedAvailabilityIncidents; }

    public boolean isDemonstrationData() { return demonstrationData; }
    public void setDemonstrationData(boolean demonstrationData) { this.demonstrationData = demonstrationData; }

    public boolean isActive() { return active; }
    public void setActive(boolean active) { this.active = active; }
}
