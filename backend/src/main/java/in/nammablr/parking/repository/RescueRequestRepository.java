package in.nammablr.parking.repository;

import in.nammablr.parking.model.RescueRequest;
import in.nammablr.parking.model.RescueStatus;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface RescueRequestRepository extends JpaRepository<RescueRequest, Long> {
    Optional<RescueRequest> findByRescueCode(String rescueCode);

    List<RescueRequest> findAllByOrderByReportedAtDesc();

    List<RescueRequest> findByBookingIdOrderByReportedAtDesc(Long bookingId);

    List<RescueRequest> findByStatusInOrderByReportedAtDesc(List<RescueStatus> statuses);
}
