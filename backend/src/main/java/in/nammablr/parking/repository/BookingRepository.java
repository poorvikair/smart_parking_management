package in.nammablr.parking.repository;

import in.nammablr.parking.model.Booking;
import in.nammablr.parking.model.BookingStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.ZonedDateTime;
import java.util.List;
import java.util.Optional;

public interface BookingRepository extends JpaRepository<Booking, Long> {
    Optional<Booking> findByBookingCode(String bookingCode);

    List<Booking> findAllByOrderByCreatedAtDesc();

    List<Booking> findByFacilityIdOrderByCreatedAtDesc(Long facilityId);

    @Query("SELECT COUNT(b) > 0 FROM Booking b WHERE b.slot.id = :slotId " +
            "AND b.status IN :activeStatuses " +
            "AND b.entryTime < :exitTime AND b.exitTime > :entryTime")
    boolean existsOverlappingBooking(
            @Param("slotId") Long slotId,
            @Param("activeStatuses") List<BookingStatus> activeStatuses,
            @Param("entryTime") ZonedDateTime entryTime,
            @Param("exitTime") ZonedDateTime exitTime
    );
}
