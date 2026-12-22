package in.nammablr.parking.repository;

import in.nammablr.parking.model.ParkingSlot;
import in.nammablr.parking.model.SlotStatus;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface ParkingSlotRepository extends JpaRepository<ParkingSlot, Long> {
    List<ParkingSlot> findByFacilityIdOrderBySlotCodeAsc(Long facilityId);

    List<ParkingSlot> findByFacilityIdAndStatusOrderByDistanceFromHubMetersAsc(Long facilityId, SlotStatus status);

    List<ParkingSlot> findByStatusOrderByDistanceFromHubMetersAsc(SlotStatus status);

    Optional<ParkingSlot> findByFacilityIdAndSlotCode(Long facilityId, String slotCode);

    /**
     * Pessimistic write lock prevents double-booking and guarantees two simultaneous
     * ParkRescue transfers can never claim the same replacement slot.
     */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT s FROM ParkingSlot s WHERE s.id = :id")
    Optional<ParkingSlot> findByIdForUpdate(@Param("id") Long id);
}
