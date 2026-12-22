package in.nammablr.parking.config;

import in.nammablr.parking.exception.ApiException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;

/**
 * Protects administrative ParkRescue verification and slot-override operations.
 * In production (app.demo.mode=false), requests MUST present a matching X-Admin-Token
 * matching the server-side APP_ADMIN_TOKEN environment variable.
 * In college evaluation demo mode (app.demo.mode=true), explicitly marked simulation
 * verification is also permitted while logging the actor.
 */
@Component
public class AdminAuthGuard {

    @Value("${app.demo.mode:true}")
    private boolean demoMode;

    @Value("${app.admin.token:}")
    private String adminToken;

    public String requireAdminOrDemoActor(String providedToken, String demoRoleHeader, boolean allowSimulation) {
        if (adminToken != null && !adminToken.isBlank()) {
            if (providedToken != null && constantTimeEquals(providedToken, adminToken)) {
                return "ADMIN_TOKEN_VERIFIED";
            }
            if (!demoMode) {
                throw new ApiException(HttpStatus.UNAUTHORIZED,
                        "Valid X-Admin-Token header is required for administrative verification.");
            }
        }

        if (!demoMode) {
            throw new ApiException(HttpStatus.FORBIDDEN,
                    "Administrative operations are locked until APP_ADMIN_TOKEN is configured.");
        }

        if (allowSimulation || "ADMIN".equalsIgnoreCase(demoRoleHeader) || "OPERATOR".equalsIgnoreCase(demoRoleHeader)) {
            return allowSimulation ? "DEMO_SIMULATION_MODE" : "DEMO_ADMIN_ROLE";
        }

        throw new ApiException(HttpStatus.FORBIDDEN,
                "Admin role verification required. Use Demo Admin role or explicit simulation control.");
    }

    private boolean constantTimeEquals(String a, String b) {
        return MessageDigest.isEqual(
                a.getBytes(StandardCharsets.UTF_8),
                b.getBytes(StandardCharsets.UTF_8)
        );
    }
}
