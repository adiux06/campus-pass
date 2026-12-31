package campus.user;

import campus.common.Identity;
import jakarta.validation.Valid;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
public class ProfileController {
  private final ProfileService service;

  ProfileController(ProfileService service) {
    this.service = service;
  }

  @GetMapping({"/api/auth/me", "/api/users/me"})
  Profile me(@AuthenticationPrincipal Identity who) {
    return service.get(who.id());
  }

  @PatchMapping("/api/users/me")
  Profile edit(@AuthenticationPrincipal Identity who, @Valid @RequestBody StudentDetails details) {
    return service.edit(who.id(), details);
  }
}
