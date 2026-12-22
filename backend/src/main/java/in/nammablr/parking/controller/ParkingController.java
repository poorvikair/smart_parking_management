package in.nammablr.parking.controller;

import in.nammablr.parking.dto.ReliabilityReportDto;
import in.nammablr.parking.model.ParkingFacility;
import in.nammablr.parking.model.ParkingSlot;
import in.nammablr.parking.model.SlotStatus;
import in.nammablr.parking.model.VehicleCategory;
import in.nammablr.parking.repository.ParkingFacilityRepository;
import in.nammablr.parking.repository.ParkingSlotRepository;
import in.nammablr.parking.service.ParkingReliabilityService;
import org.springframework.web.bind.annotation.*;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/parking")
public class ParkingController {

    private final ParkingFacilityRepository facilityRepository;
    private final ParkingSlotRepository slotRepository;
    private final ParkingReliabilityService reliabilityService;

    public ParkingController(
            ParkingFacilityRepository facilityRepository,
            ParkingSlotRepository slotRepository,
            ParkingReliabilityService reliabilityService
    ) {
        this.facilityRepository = facilityRepository;
        this.slotRepository = slotRepository;
        this.reliabilityService = reliabilityService;
    }

    @GetMapping("/facilities")
    public List<Map<String, Object>> listFacilities(@RequestParam(required = false) String search) {
        List<ParkingFacility> facilities = (search == null || search.isBlank())
                ? facilityRepository.findByActiveTrueOrderByLocalityAsc()
                : facilityRepository.searchActive(search.trim());

        return facilities.stream().map(f -> {
            List<ParkingSlot> slots = slotRepository.findByFacilityIdOrderBySlotCodeAsc(f.getId());
            long availableCount = slots.stream().filter(s -> s.getStatus() == SlotStatus.AVAILABLE).count();
            ReliabilityReportDto reliability = reliabilityService.calculateReport(f);

            Map<String, Object> item = new LinkedHashMap<>();
            item.put("id", f.getId());
            item.put("slug", f.getSlug());
            item.put("nameEn", f.getNameEn());
            item.put("nameKn", f.getNameKn());
            item.put("locality", f.getLocality());
            item.put("addressEn", f.getAddressEn());
            item.put("addressKn", f.getAddressKn());
            item.put("latitude", f.getLatitude());
            item.put("longitude", f.getLongitude());
            item.put("twoWheelerRateInr", f.getBaseTwoWheelerRateInr());
            item.put("fourWheelerRateInr", f.getBaseFourWheelerRateInr());
            item.put("totalSlots", slots.size());
            item.put("availableSlots", availableCount);
            item.put("operatingHours", f.getOperatingHours());
            item.put("demonstrationData", f.isDemonstrationData());
            item.put("reliability", reliability);
            return item;
        }).toList();
    }

    @GetMapping("/available-slots")
    public List<ParkingSlot> getAvailableSlots(
            @RequestParam(required = false) Long facilityId,
            @RequestParam(required = false) VehicleCategory vehicleCategory
    ) {
        List<ParkingSlot> slots = (facilityId == null)
                ? slotRepository.findByStatusOrderByDistanceFromHubMetersAsc(SlotStatus.AVAILABLE)
                : slotRepository.findByFacilityIdAndStatusOrderByDistanceFromHubMetersAsc(facilityId, SlotStatus.AVAILABLE);

        if (vehicleCategory == null) {
            return slots;
        }
        return slots.stream()
                .filter(s -> s.getVehicleCategory().canFit(vehicleCategory))
                .toList();
    }

    @GetMapping("/reliability")
    public List<ReliabilityReportDto> getReliabilityIndex() {
        return reliabilityService.getAllFacilityReports();
    }
}
