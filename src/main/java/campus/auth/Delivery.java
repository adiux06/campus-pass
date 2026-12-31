package campus.auth;

import java.net.URI;
import java.nio.file.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.*;
import org.springframework.http.HttpStatus;
import org.springframework.mail.*;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.web.server.ResponseStatusException;

interface Delivery {
  void send(String email, String link);
}

@Configuration
class MailConfig {
  @Bean
  @Profile("local & !prod & !production")
  Delivery preview(
      @Value("${campus.url}") String url,
      @Value("${server.address:}") String address,
      @Value("${campus.preview:${user.home}/.campus-pass-mail}") String directory) {
    if (!"127.0.0.1".equals(address)
        || !java.util.Set.of("127.0.0.1", "localhost").contains(URI.create(url).getHost()))
      throw new IllegalStateException("Preview requires loopback");
    return (email, link) -> {
      try {
        Path dir = Files.createDirectories(Path.of(directory));
        Path file = Files.createTempFile(dir, "campus-", ".txt");
        Files.writeString(file, email + System.lineSeparator() + link);
      } catch (Exception e) {
        throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Preview unavailable.");
      }
    };
  }

  @Bean
  @Profile("!local | prod | production")
  Delivery smtp(
      JavaMailSender sender,
      @Value("${MAIL_FROM}") String from,
      @Value("${campus.url}") String url,
      @Value("${server.servlet.session.cookie.secure}") boolean secure) {
    if (!url.startsWith("https://") || !secure)
      throw new IllegalStateException("SMTP deployment requires HTTPS and secure cookies");
    return (email, link) -> {
      var msg = new SimpleMailMessage();
      msg.setFrom(from);
      msg.setTo(email);
      msg.setSubject("Campus Pass account link");
      msg.setText("Open this private, single-use link: " + link);
      try {
        sender.send(msg);
      } catch (MailException e) {
        throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Mail unavailable.");
      }
    };
  }
}
