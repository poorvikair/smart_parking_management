package in.nammablr.parking.controller;

import in.nammablr.parking.config.AdminAuthGuard;
import in.nammablr.parking.dto.ReportFailureRequest;
import in.nammablr.parking.dto.RescueAlternativeDto;
import in.nammablr.parking.dto.RescueSummaryDto;
import in.nammablr.parking.dto.RescueTransferRequest;
import in.nammablr.parking.model.RescueRequest;
import in.nammablr.parking.service.ParkRescueService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/rescue")
public class ParkRescueController {

    private final ParkRescueService rescueService;
    private final AdminAuthGuard adminAuthGuard;

    public ParkRescueController(ParkRescueService rescueService, AdminAuthGuard adminAuthGuard) {
        this.rescueService = rescueService;
        this.adminAuthGuard = adminAuthGuard;
    }

    @PostMapping("/report")
    public ResponseEntity<RescueSummaryDto> reportFailure(@Valid @RequestBody ReportFailureRequest request) {
        RescueRequest created = rescueService.reportParkingFailure(request);
        return ResponseEntity.status(HttpStatus.CREATED).body(rescueService.toDto(created));
    }

    @PostMapping("/{id}/verify")
    public RescueSummaryDto verifyRescue(
            @PathVariable Long id,
            @RequestParam(defaultValue = "true") boolean approved,
            @RequestParam(defaultValue = "false") boolean simulationMode,
            @RequestParam(required = false) String note,
            @RequestHeader(value = "X-Admin-Token", required = false) String adminToken,
            @RequestHeader(value = "X-Demo-Role", required = false) String demoRole
    ) {
        String actor = adminAuthGuard.requireAdminOrDemoActor(adminToken, demoRole, simulationMode);
        RescueRequest updated = rescueService.verifyRescueRequest(id, approved, simulationMode, actor, note);
        return rescueService.toDto(updated);
    }

    @GetMapping("/{id}/alternatives")
    public List<RescueAlternativeDto> getAlternatives(@PathVariable Long id) {
        return rescueService.getAlternatives(id);
    }

    @PostMapping("/{id}/transfer")
    public Map<String, Object> transferBooking(
            @PathVariable Long id,
            @Valid @RequestBody RescueTransferRequest request
    ) {
        RescueRequest updated = rescueService.transferBookingAtomically(id, request);
        Map<String, Object> response = new LinkedHashMap<>();
        response.put("message", ParkRescueService.SUCCESS_MESSAGE);
        response.put("rescue", rescueService.toDto(updated));
        return response;
    }

    @GetMapping("/requests")
    public List<RescueSummaryDto> getAllRequests() {
        return rescueService.getAllRequests();
    }

    @GetMapping("/history")
    public List<RescueSummaryDto> getHistory() {
        return rescueService.getHistory();
    }
}
