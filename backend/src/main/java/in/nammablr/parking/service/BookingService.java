package in.nammablr.parking.service;

import in.nammablr.parking.dto.CreateBookingRequest;
import in.nammablr.parking.exception.ApiException;
import in.nammablr.parking.model.*;
import in.nammablr.parking.repository.BookingRepository;
import in.nammablr.parking.repository.ParkingFacilityRepository;
import in.nammablr.parking.repository.ParkingSlotRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.time.format.DateTimeParseException;
import java.util.List;
import java.util.UUID;

@Service
public class BookingService {

    private static final ZoneId IST = ZoneId.of("Asia/Kolkata");
    private static final List<BookingStatus> ACTIVE_STATUSES = List.of(
            BookingStatus.CONFIRMED,
            BookingStatus.CHECKED_IN,
            BookingStatus.RESCUE_PENDING
    );

    private final BookingRepository bookingRepository;
    private final ParkingFacilityRepository facilityRepository;
    private final ParkingSlotRepository slotRepository;

    public BookingService(
            BookingRepository bookingRepository,
            ParkingFacilityRepository facilityRepository,
            ParkingSlotRepository slotRepository
    ) {
        this.bookingRepository = bookingRepository;
        this.facilityRepository = facilityRepository;
        this.slotRepository = slotRepository;
    }

    @Transactional
    public Booking createBooking(CreateBookingRequest request) {
        ParkingFacility facility = facilityRepository.findById(request.getFacilityId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Parking facility not found."));

        // Acquire pessimistic write lock so two concurrent requests cannot double-book the same slot
        ParkingSlot slot = slotRepository.findByIdForUpdate(request.getSlotId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Parking slot not found."));

        if (!slot.getFacility().getId().equals(facility.getId())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Selected slot does not belong to the specified facility.");
        }

        if (slot.getStatus() != SlotStatus.AVAILABLE) {
            throw new ApiException(HttpStatus.CONFLICT,
                    "Slot " + slot.getSlotCode() + " is not available (current status: " + slot.getStatus() + ").");
        }

        if (!slot.getVehicleCategory().canFit(request.getVehicleCategory())) {
            throw new ApiException(HttpStatus.BAD_REQUEST,
                    "Slot " + slot.getSlotCode() + " (" + slot.getVehicleCategory().getDisplayName()
                            + ") cannot accommodate " + request.getVehicleCategory().getDisplayName() + ".");
        }

        if (request.getDurationHours() > slot.getMaxDurationHours()) {
            throw new ApiException(HttpStatus.BAD_REQUEST,
                    "Slot " + slot.getSlotCode() + " supports up to " + slot.getMaxDurationHours() + " hours.");
        }

        ZonedDateTime entryIst = parseIstDateTime(request.getEntryTime());
        ZonedDateTime exitIst = entryIst.plusHours(request.getDurationHours());

        boolean overlaps = bookingRepository.existsOverlappingBooking(
                slot.getId(), ACTIVE_STATUSES, entryIst, exitIst);
        if (overlaps) {
            throw new ApiException(HttpStatus.CONFLICT,
                    "Slot " + slot.getSlotCode() + " already has an overlapping reservation.");
        }

        slot.setStatus(SlotStatus.RESERVED);
        slotRepository.save(slot);

        String code = "BLR-" + entryIst.getYear() + "-"
                + UUID.randomUUID().toString().substring(0, 4).toUpperCase();

        Booking booking = new Booking();
        booking.setBookingCode(code);
        booking.setCustomerName(request.getCustomerName().trim());
        booking.setCustomerEmail(request.getCustomerEmail().trim().toLowerCase());
        booking.setFacility(facility);
        booking.setSlot(slot);
        booking.setOriginalSlot(slot);
        booking.setVehicleNumber(request.getVehicleNumber().trim().toUpperCase().replaceAll("\\s+", ""));
        booking.setVehicleCategory(request.getVehicleCategory());
        booking.setEntryTime(entryIst);
        booking.setExitTime(exitIst);
        booking.setDurationHours(request.getDurationHours());
        booking.setOriginalHourlyRateInr(slot.getHourlyRateInr());
        booking.setTotalAmountInr(slot.getHourlyRateInr() * request.getDurationHours());
        booking.setStatus(BookingStatus.CONFIRMED);
        booking.setUpdatedAt(ZonedDateTime.now(IST));

        return bookingRepository.save(booking);
    }

    public Booking getBookingById(Long id) {
        return bookingRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Booking not found."));
    }

    public List<Booking> listBookings() {
        return bookingRepository.findAllByOrderByCreatedAtDesc();
    }

    private ZonedDateTime parseIstDateTime(String input) {
        try {
            return ZonedDateTime.parse(input).withZoneSameInstant(IST);
        } catch (DateTimeParseException ignored) {
            try {
                return LocalDateTime.parse(input).atZone(IST);
            } catch (DateTimeParseException e) {
                throw new ApiException(HttpStatus.BAD_REQUEST,
                        "Invalid entry time format. Use ISO format e.g. 2026-12-22T10:00");
            }
        }
    }
}
