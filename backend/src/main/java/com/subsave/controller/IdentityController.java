package com.subsave.controller;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.time.*;
import java.util.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSenderImpl;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/auth")
public class IdentityController {
  private final Api api;
  private final JavaMailSenderImpl mail;
  private final String host, from;
  private final String frontend;

  public IdentityController(
      Api api,
      @Value("${SMTP_HOST:}") String host,
      @Value("${SMTP_PORT:587}") int port,
      @Value("${SMTP_USER:}") String username,
      @Value("${SMTP_PASSWORD:}") String password,
      @Value("${SMTP_FROM:noreply@subsave.local}") String from,
      @Value("${app.origin}") String frontend) {
    this.api = api;
    this.host = host;
    this.from = from;
    this.frontend = frontend;
    mail = new JavaMailSenderImpl();
    mail.setHost(host);
    mail.setPort(port);
    mail.setUsername(username);
    mail.setPassword(password);
    mail.getJavaMailProperties().setProperty("mail.smtp.auth", String.valueOf(!username.isBlank()));
    mail.getJavaMailProperties().setProperty("mail.smtp.starttls.enable", "true");
    mail.getJavaMailProperties().setProperty("mail.smtp.starttls.required", "true");
    mail.getJavaMailProperties().setProperty("mail.smtp.connectiontimeout", "5000");
    mail.getJavaMailProperties().setProperty("mail.smtp.timeout", "5000");
  }

  record Email(@NotBlank @jakarta.validation.constraints.Email String email) {}

  record Reset(@NotNull UUID token, @NotBlank @Size(min = 10, max = 72) String password) {}

  boolean configured() {
    return !host.isBlank();
  }

  void send(UUID uid, String email, String purpose) {
    if (!configured())
      throw new ResponseStatusException(
          HttpStatus.SERVICE_UNAVAILABLE,
          "Email delivery is not configured. Set SMTP credentials to enable this feature.");
    var token = UUID.randomUUID();
    api.database()
        .update(
            "insert into identity_tokens(token,user_id,purpose,expires_at)values(?,?,?,?)",
            token,
            uid,
            purpose,
            java.sql.Timestamp.from(Instant.now().plusSeconds(1800)));
    var m = new SimpleMailMessage();
    m.setFrom(from);
    m.setTo(email);
    m.setSubject(
        purpose.equals("verify") ? "Verify your SubSave email" : "Reset your SubSave password");
    m.setText(
        "Open "
            + frontend
            + "/"
            + (purpose.equals("verify") ? "verify-email" : "reset-password")
            + "?token="
            + token
            + "\nThis link expires in 30 minutes. If you did not request this, ignore this email.");
    try {
      mail.send(m);
    } catch (Exception e) {
      api.database().update("delete from identity_tokens where token=?", token);
      throw new ResponseStatusException(
          HttpStatus.SERVICE_UNAVAILABLE, "Email delivery failed; try again later.");
    }
  }

  @PostMapping("/forgot-password")
  Map<String, String> forgot(@Valid @RequestBody Email e, HttpServletRequest req) {
    api.limit(req);
    if (!configured())
      throw new ResponseStatusException(
          HttpStatus.SERVICE_UNAVAILABLE, "Email delivery is not configured");
    var ids =
        api.database()
            .queryForList(
                "select id from users where email=?",
                UUID.class,
                e.email().trim().toLowerCase(Locale.ROOT));
    if (!ids.isEmpty()) send(ids.getFirst(), e.email(), "reset");
    return Map.of("message", "If an account exists, a reset link has been sent.");
  }

  @PostMapping("/send-verification")
  Map<String, String> verifyRequest(HttpServletRequest req) {
    UUID uid = api.user(req);
    api.limit(req);
    send(uid, (String) api.profile(uid).get("email"), "verify");
    return Map.of("message", "Verification email sent");
  }

  UUID consume(UUID token, String purpose) {
    var ids =
        api.database()
            .queryForList(
                "delete from identity_tokens where token=? and purpose=? and expires_at>now()"
                    + " returning user_id",
                UUID.class,
                token,
                purpose);
    if (ids.isEmpty())
      throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Link is invalid or expired");
    return ids.getFirst();
  }

  @PostMapping("/reset-password")
  @Transactional
  void reset(@Valid @RequestBody Reset r, HttpServletRequest req) {
    api.limit(req);
    UUID id = consume(r.token(), "reset");
    api.database()
        .update(
            "update users set password_hash=? where id=?",
            api.passwordEncoder().encode(r.password()),
            id);
    api.database().update("delete from sessions where user_id=?", id);
    api.database().update("delete from identity_tokens where user_id=? and purpose='reset'", id);
  }

  @GetMapping("/verify-email")
  @Transactional
  Map<String, String> verify(@RequestParam UUID token) {
    api.database()
        .update("update users set email_verified=true where id=?", consume(token, "verify"));
    return Map.of("message", "Email verified. You can now sign in.");
  }
}
