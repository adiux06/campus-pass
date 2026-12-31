package campus.auth;

import campus.user.StudentDetails;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;

class Forms {
  record Register(
      @NotBlank @Email @Size(max = 254) String email,
      @NotBlank @Pattern(regexp = "[A-Za-z0-9-]{3,32}") String rollNumber,
      @Valid @NotNull StudentDetails details,
      @NotBlank @Size(max = 72) String password,
      @NotBlank @Size(max = 72) String confirmPassword) {}

  record Login(
      @NotBlank @Email @Size(max = 254) String email, @NotBlank @Size(max = 72) String password) {}

  record Address(@Email @NotBlank @Size(max = 254) String email) {}

  record Token(@NotBlank @Size(max = 128) String token) {}

  record Reset(
      @NotBlank @Size(max = 128) String token,
      @NotBlank @Size(max = 72) String password,
      @NotBlank @Size(max = 72) String confirmPassword) {}
}
