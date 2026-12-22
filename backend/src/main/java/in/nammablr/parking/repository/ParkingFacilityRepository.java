package in.nammablr.parking.repository;

import in.nammablr.parking.model.ParkingFacility;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface ParkingFacilityRepository extends JpaRepository<ParkingFacility, Long> {
    Optional<ParkingFacility> findBySlug(String slug);

    List<ParkingFacility> findByActiveTrueOrderByLocalityAsc();

    @Query("SELECT f FROM ParkingFacility f WHERE f.active = true AND (" +
            "LOWER(f.locality) LIKE LOWER(CONCAT('%', :q, '%')) OR " +
            "LOWER(f.nameEn) LIKE LOWER(CONCAT('%', :q, '%')) OR " +
            "LOWER(f.nameKn) LIKE LOWER(CONCAT('%', :q, '%')))")
    List<ParkingFacility> searchActive(@Param("q") String query);
}
