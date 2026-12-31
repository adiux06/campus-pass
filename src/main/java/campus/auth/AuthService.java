package campus.auth;

import static campus.auth.Tokens.Kind.*;
import static campus.exception.Errors.bad;

import campus.common.Identity;
import campus.security.Limits;
import campus.user.Users;
import java.util.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class AuthService {
  private final Users users;
  private final Tokens tokens;
  private final Delivery delivery;
  private final BCryptPasswordEncoder encoder;
  private final Limits limits;
  private final String domain;

  public String domain() {
    return domain;
  }

  private final String url, dummy;

  AuthService(
      Users users,
      Tokens tokens,
      Delivery delivery,
      BCryptPasswordEncoder encoder,
      Limits limits,
      @Value("${campus.domain}") String domain,
      @Value("${campus.url}") String url) {
    this.users = users;
    this.tokens = tokens;
    this.delivery = delivery;
    this.encoder = encoder;
    this.limits = limits;
    this.domain = domain;
    this.url = url;
    dummy = encoder.encode(UUID.randomUUID().toString());
  }

  private String normalize(String email) {
    return email.strip().toLowerCase(Locale.ROOT);
  }

  private boolean longPassword(String value) {
    return value.getBytes(java.nio.charset.StandardCharsets.UTF_8).length > 72;
  }

  private String hash(String password, String confirm) {
    if (!password.equals(confirm)) throw bad("Passwords do not match.");
    if (password.length() < 12 || longPassword(password))
      throw bad("Use at least 12 characters and at most 72 UTF-8 bytes.");
    return encoder.encode(password);
  }

  private void issue(UUID id, String email, Tokens.Kind kind) {
    delivery.send(email, url + "/#/" + kind.path + "?token=" + tokens.issue(id, kind));
  }

  @Transactional
  public void register(Forms.Register form, String ip) {
    limits.check("signup:" + ip, 12);
    String email = normalize(form.email());
    if (!email.matches("[a-z0-9][a-z0-9._+-]*@" + java.util.regex.Pattern.quote(domain)))
      throw bad("Use your @" + domain + " address.");
    UUID id =
        users.create(
            email,
            hash(form.password(), form.confirmPassword()),
            form.rollNumber().toUpperCase(Locale.ROOT),
            form.details(),
            domain);
    issue(id, email, VERIFY);
  }

  public UsernamePasswordAuthenticationToken login(Forms.Login form, String ip) {
    var email = normalize(form.email());
    limits.check("login:" + ip, 30);
    limits.check("account:" + email, 6);
    var u = users.find(email).orElse(null);
    if (longPassword(form.password())
        || !encoder.matches(form.password(), u == null ? dummy : u.hash())
        || u == null
        || u.status().equals("DISABLED"))
      throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Email or password incorrect.");
    if (!u.status().equals("ACTIVE"))
      throw new ResponseStatusException(
          HttpStatus.FORBIDDEN, "Verify your email before signing in.");
    return UsernamePasswordAuthenticationToken.authenticated(
        new Identity(u.id(), email, u.version()),
        null,
        users.roles(u.id()).stream().map(r -> new SimpleGrantedAuthority("ROLE_" + r)).toList());
  }

  @Transactional
  public void request(String address, String ip, Tokens.Kind kind) {
    String email = normalize(address);
    limits.check("mail:" + ip, 20);
    limits.check("to:" + email, 4);
    users
        .find(email)
        .filter(u -> u.status().equals(kind == RESET ? "ACTIVE" : "PENDING"))
        .ifPresent(u -> issue(u.id(), email, kind));
  }

  @Transactional
  public void verify(String raw) {
    if (users.verify(tokens.consume(raw, VERIFY)) != 1) throw bad("Invalid or expired link.");
  }

  @Transactional
  public void reset(Forms.Reset form) {
    UUID id = tokens.consume(form.token(), RESET);
    if (users.reset(id, hash(form.password(), form.confirmPassword())) != 1)
      throw bad("Invalid or expired link.");
  }
}
