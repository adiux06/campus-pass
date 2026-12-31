package campus.security;

import campus.common.Identity;
import campus.exception.Errors;
import campus.user.Users;
import jakarta.servlet.*;
import jakarta.servlet.http.*;
import java.io.IOException;
import java.util.*;
import org.springframework.context.annotation.*;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.context.*;
import org.springframework.web.filter.OncePerRequestFilter;

@Configuration
public class SecurityConfig {
  @Bean
  BCryptPasswordEncoder encoder() {
    return new BCryptPasswordEncoder(12);
  }

  @Bean
  SecurityContextRepository sessions() {
    return new HttpSessionSecurityContextRepository();
  }

  @Bean
  SecurityFilterChain chain(HttpSecurity http, Users users, SecurityContextRepository sessions)
      throws Exception {
    return http.securityContext(c -> c.securityContextRepository(sessions))
        .requestCache(c -> c.disable())
        .logout(l -> l.disable())
        .authorizeHttpRequests(
            a ->
                a.requestMatchers(HttpMethod.GET, "/api/auth/csrf", "/api/events", "/api/events/*")
                    .permitAll()
                    .requestMatchers(
                        HttpMethod.POST,
                        "/api/auth/login",
                        "/api/auth/register",
                        "/api/auth/forgot-password",
                        "/api/auth/reset-password",
                        "/api/auth/verify-email",
                        "/api/auth/resend-verification")
                    .permitAll()
                    .requestMatchers("/api/auth/me", "/api/auth/logout", "/api/users/me")
                    .authenticated()
                    .requestMatchers("/api/tickets/**", "/api/events/*/tickets")
                    .hasRole("STUDENT")

                    // Phase 3: Role-based authorization
                    .requestMatchers("/api/organizer/**")
                    .hasRole("ORGANIZER")
                    .requestMatchers("/api/faculty/**")
                    .hasRole("FACULTY")
                    .requestMatchers("/api/admin/**")
                    .hasRole("ADMIN")

                    .requestMatchers("/api/**")
                    .denyAll()
                    .anyRequest()
                    .permitAll())
        .exceptionHandling(
            h ->
                h.authenticationEntryPoint((r, s, e) -> Errors.reject(s, 401, "Please sign in."))
                    .accessDeniedHandler(
                        (r, s, e) ->
                            Errors.reject(
                                s, 403, "Access denied or form expired. Refresh and try again.")))
        .addFilterAfter(
            new OncePerRequestFilter() {
              protected void doFilterInternal(
                  HttpServletRequest req, HttpServletResponse res, FilterChain chain)
                  throws IOException, ServletException {
                var auth = SecurityContextHolder.getContext().getAuthentication();
                if (auth != null
                    && auth.getPrincipal() instanceof Identity who
                    && req.getRequestURI().startsWith("/api/")) {
                  var held =
                      auth.getAuthorities().stream()
                          .map(a -> a.getAuthority().substring(5))
                          .sorted()
                          .toList();
                  var existing = req.getSession(false);
                  boolean expired =
                      existing == null
                          || System.currentTimeMillis() - existing.getCreationTime()
                              >= java.time.Duration.ofHours(8).toMillis();
                  if (expired
                      || !users.active(who.id(), who.version())
                      || !held.equals(users.roles(who.id()))) {
                    SecurityContextHolder.clearContext();
                    var session = req.getSession(false);
                    if (session != null) session.invalidate();
                  }
                }
                chain.doFilter(req, res);
              }
            },
            SecurityContextHolderFilter.class)
        .build();
  }
}