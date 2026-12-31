package campus.auth;

import jakarta.servlet.http.*;
import jakarta.validation.Valid;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.authentication.logout.SecurityContextLogoutHandler;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/auth")
public class AuthController {
  private final AuthService auth;
  private final SecurityContextRepository sessions;

  AuthController(AuthService auth, SecurityContextRepository sessions) {
    this.auth = auth;
    this.sessions = sessions;
  }

  @GetMapping("/csrf")
  Map<String, String> csrf(CsrfToken token) {
    return Map.of("token", token.getToken(), "domain", auth.domain());
  }

  @PostMapping("/register")
  @ResponseStatus(HttpStatus.CREATED)
  void register(@Valid @RequestBody Forms.Register form, HttpServletRequest req) {
    auth.register(form, req.getRemoteAddr());
  }

  @PostMapping("/login")
  void login(
      @Valid @RequestBody Forms.Login form, HttpServletRequest req, HttpServletResponse res) {
    var principal = auth.login(form, req.getRemoteAddr());
    // Rotate the session and CSRF secret at the identity boundary.
    req.getSession().invalidate();
    var context = SecurityContextHolder.createEmptyContext();
    context.setAuthentication(principal);
    SecurityContextHolder.setContext(context);
    sessions.saveContext(context, req, res);
  }

  @PostMapping("/logout")
  void logout(HttpServletRequest req, HttpServletResponse res) {
    new SecurityContextLogoutHandler()
        .logout(req, res, SecurityContextHolder.getContext().getAuthentication());
  }

  @PostMapping("/verify-email")
  void verify(@Valid @RequestBody Forms.Token token) {
    auth.verify(token.token());
  }

  @PostMapping("/reset-password")
  void reset(@Valid @RequestBody Forms.Reset form) {
    auth.reset(form);
  }

  @PostMapping("/forgot-password")
  void forgot(@Valid @RequestBody Forms.Address form, HttpServletRequest req) {
    send(form, req, Tokens.Kind.RESET);
  }

  @PostMapping("/resend-verification")
  void resend(@Valid @RequestBody Forms.Address form, HttpServletRequest req) {
    send(form, req, Tokens.Kind.VERIFY);
  }

  private void send(Forms.Address form, HttpServletRequest req, Tokens.Kind kind) {
    try {
      auth.request(form.email(), req.getRemoteAddr(), kind);
    } catch (ResponseStatusException e) {
      if (e.getStatusCode().value() != 503) throw e;
    }
  }
}
