package in.nammablr.parking;

import jakarta.annotation.PostConstruct;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

import java.util.TimeZone;

@SpringBootApplication
public class NammaParkApplication {

    @PostConstruct
    public void initTimezone() {
        // Ensure all booking timestamps default to Bengaluru local time (IST)
        TimeZone.setDefault(TimeZone.getTimeZone("Asia/Kolkata"));
    }

    public static void main(String[] args) {
        SpringApplication.run(NammaParkApplication.class, args);
    }
}
