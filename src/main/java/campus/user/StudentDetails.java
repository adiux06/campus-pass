package campus.user;

import jakarta.validation.constraints.*;

public record StudentDetails(
    @NotBlank @Size(max = 100) String fullName,
    @NotBlank @Size(max = 80) String department,
    @NotBlank @Size(max = 80) String branch,
    @Min(2000) @Max(2200) int graduationYear) {}
