package com.subsave.controller;

import com.subsave.notification.MailGateway;
import com.subsave.security.TokenService;
import com.subsave.util.Finance;
import jakarta.servlet.http.*;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.math.*;
import java.time.*;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api")
public class Api {
  @Value("${SMTP_HOST:}")
  String smtpHost;

  final MailGateway mail;
  final TokenService tokens;
  final JdbcTemplate db;
  final BCryptPasswordEncoder passwords;
  final boolean secure;
  final String origin;
  final Map<String, java.util.concurrent.atomic.AtomicInteger> attempts = new ConcurrentHashMap<>();

  public Api(
      MailGateway mail,
      TokenService tokens,
      JdbcTemplate db,
      BCryptPasswordEncoder passwords,
      @Value("${app.secure-cookie}") boolean secure,
      @Value("${app.origin}") String origin) {
    this.mail = mail;
    this.tokens = tokens;
    this.db = db;
    this.passwords = passwords;
    this.secure = secure;
    this.origin = origin;
  }

  record Credentials(
      @NotBlank @Email String email,
      @NotBlank @Size(min = 10, max = 72) String password,
      String fullName) {}

  record Subscription(
      @NotBlank @Size(max = 120) String name,
      @Size(max = 120) String provider,
      @NotBlank String category,
      @NotNull @DecimalMin("0") @DecimalMax("999999999") BigDecimal amount,
      @Pattern(regexp = "INR") String currency,
      @Pattern(regexp = "Weekly|Monthly|Quarterly|Half-yearly|Yearly|Custom") String billingCycle,
      @Min(1) Integer customInterval,
      @NotNull LocalDate startDate,
      @NotNull LocalDate nextRenewalDate,
      @PastOrPresent LocalDate lastUsedDate,
      @Pattern(regexp = "Unknown|Frequently|Occasionally|Rarely") String usageFrequency,
      boolean autoRenew,
      @Size(max = 120) String paymentMethodLabel,
      @Size(max = 2000) String cancellationUrl,
      @Pattern(regexp = "Active|Trial|Paused|Cancelled|Expired|Archived") String status,
      @Size(max = 4000) String notes,
      @Min(0) @Max(365) Integer reminderDays) {}

  void origin(HttpServletRequest req) {
    if (!Set.of("GET", "HEAD", "OPTIONS").contains(req.getMethod())
        && (!origin.equals(req.getHeader("Origin"))
            || !"XMLHttpRequest".equals(req.getHeader("X-Requested-With"))))
      throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Origin validation failed");
  }

  String readCookie(HttpServletRequest req, String name) {
    return Arrays.stream(Optional.ofNullable(req.getCookies()).orElse(new Cookie[0]))
        .filter(c -> c.getName().equals(name))
        .map(Cookie::getValue)
        .findFirst()
        .orElse("");
  }

  public JdbcTemplate database() {
    return db;
  }

  public BCryptPasswordEncoder passwordEncoder() {
    return passwords;
  }

  UUID user(HttpServletRequest req) {
    origin(req);
    try {
      var jwt = tokens.verify(readCookie(req, "subsave_access"));
      var ids =
          db.queryForList(
              "select user_id from sessions where token=? and expires_at>now()",
              UUID.class,
              jwt.getClaimAsString("session"));
      if (ids.isEmpty() || !ids.getFirst().toString().equals(jwt.getSubject()))
        throw new IllegalArgumentException();
      return ids.getFirst();
    } catch (Exception e) {
      throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Please sign in again");
    }
  }

  void limit(HttpServletRequest r) {
    origin(r);
    String key = r.getRemoteAddr() + ":" + Instant.now().getEpochSecond() / 60;
    if (attempts.size() > 10000) attempts.clear();
    if (attempts
            .computeIfAbsent(key, k -> new java.util.concurrent.atomic.AtomicInteger())
            .incrementAndGet()
        > 12)
      throw new ResponseStatusException(
          HttpStatus.TOO_MANY_REQUESTS, "Too many attempts; try again next minute");
  }

  Map<String, Object> profile(UUID id) {
    return db.queryForMap(
        "select id,full_name,email,budget,email_verified,is_demo,email_reminders from users where"
            + " id=?",
        id);
  }

  void cookie(HttpServletResponse r, String token, long age) {
    r.addHeader(
        "Set-Cookie",
        ResponseCookie.from("subsave_session", token)
            .httpOnly(true)
            .secure(secure)
            .sameSite("Strict")
            .path("/api")
            .maxAge(age)
            .build()
            .toString());
  }

  void access(HttpServletResponse res, UUID id, String session) {
    res.addHeader(
        "Set-Cookie",
        ResponseCookie.from("subsave_access", tokens.issue(id, session))
            .httpOnly(true)
            .secure(secure)
            .sameSite("Strict")
            .path("/api")
            .maxAge(900)
            .build()
            .toString());
  }

  void session(UUID id, HttpServletResponse res) {
    String t = UUID.randomUUID().toString() + UUID.randomUUID();
    db.update(
        "insert into sessions(token,user_id,expires_at)values(?,?,?)",
        tokens.refreshDigest(t),
        id,
        java.sql.Timestamp.from(Instant.now().plusSeconds(604800)));
    cookie(res, t, 604800);
    access(res, id, tokens.refreshDigest(t));
  }

  @PostMapping("/auth/register")
  @Transactional
  Map<String, Object> register(
      @Valid @RequestBody Credentials c, HttpServletRequest req, HttpServletResponse res) {
    limit(req);
    if (c.fullName() == null || c.fullName().isBlank() || c.fullName().length() > 120)
      throw new ResponseStatusException(
          HttpStatus.BAD_REQUEST, "Full name required (maximum 120 characters)");
    UUID id = UUID.randomUUID();
    db.update(
        "insert into users(id,full_name,email,password_hash)values(?,?,?,?)",
        id,
        c.fullName(),
        c.email().trim().toLowerCase(Locale.ROOT),
        passwords.encode(c.password()));
    session(id, res);
    return profile(id);
  }

  @PostMapping("/auth/login")
  Map<String, Object> login(
      @Valid @RequestBody Credentials c, HttpServletRequest req, HttpServletResponse res) {
    limit(req);
    var rows =
        db.queryForList(
            "select * from users where email=?", c.email().trim().toLowerCase(Locale.ROOT));
    if (rows.isEmpty()
        || !passwords.matches(c.password(), (String) rows.getFirst().get("password_hash")))
      throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Email or password is incorrect");
    UUID id = (UUID) rows.getFirst().get("id");
    session(id, res);
    return profile(id);
  }

  @PostMapping("/auth/logout")
  void logout(HttpServletRequest req, HttpServletResponse res) {
    UUID id = user(req);
    db.update("delete from sessions where user_id=?", id);
    cookie(res, "", 0);
    res.addHeader(
        "Set-Cookie",
        ResponseCookie.from("subsave_access", "")
            .httpOnly(true)
            .secure(secure)
            .sameSite("Strict")
            .path("/api")
            .maxAge(0)
            .build()
            .toString());
  }

  @PostMapping("/auth/refresh")
  @Transactional
  Map<String, Object> refresh(HttpServletRequest req, HttpServletResponse res) {
    origin(req);
    String token = tokens.refreshDigest(readCookie(req, "subsave_session"));
    var rows =
        db.queryForList(
            "delete from sessions where token=? and expires_at>now() returning user_id",
            UUID.class,
            token);
    if (rows.isEmpty())
      throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Session expired");
    session(rows.getFirst(), res);
    return profile(rows.getFirst());
  }

  @GetMapping("/user/profile")
  Map<String, Object> me(HttpServletRequest req) {
    return profile(user(req));
  }

  record Profile(
      @NotBlank @Size(max = 120) String fullName,
      @NotNull @DecimalMin("0") BigDecimal budget,
      boolean emailReminders) {}

  @PutMapping("/user/profile")
  @Transactional
  Map<String, Object> update(@Valid @RequestBody Profile p, HttpServletRequest req) {
    UUID id = user(req);
    db.update(
        "insert into budget_history(id,user_id,monthly_limit) select ?,id,? from users where id=?"
            + " and budget<>?",
        UUID.randomUUID(),
        p.budget(),
        id,
        p.budget());
    db.update(
        "update users set full_name=?,budget=?,email_reminders=? where id=?",
        p.fullName(),
        p.budget(),
        p.emailReminders(),
        id);
    return profile(id);
  }

  @DeleteMapping("/user/profile")
  @Transactional
  void deleteAccount(HttpServletRequest req, HttpServletResponse res) {
    db.update("delete from users where id=?", user(req));
    cookie(res, "", 0);
    res.addHeader(
        "Set-Cookie",
        ResponseCookie.from("subsave_access", "")
            .httpOnly(true)
            .secure(secure)
            .sameSite("Strict")
            .path("/api")
            .maxAge(0)
            .build()
            .toString());
  }

  Map<String, Object> own(UUID uid, UUID id) {
    var rows = db.queryForList("select * from subscriptions where id=? and user_id=?", id, uid);
    if (rows.isEmpty())
      throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Subscription not found");
    return rows.getFirst();
  }

  BigDecimal monthly(Map<String, Object> s) {
    return Finance.monthly(
        (BigDecimal) s.get("amount"),
        (String) s.get("billing_cycle"),
        (Integer) s.get("custom_interval"));
  }

  LocalDate date(Object x) {
    return x == null ? null : LocalDate.parse(x.toString());
  }

  boolean active(Map<String, Object> s) {
    return "Active".equals(s.get("status"));
  }

  List<Map<String, Object>> subs(UUID uid) {
    var rows =
        db.queryForList(
            "select * from subscriptions where user_id=? order by created_at desc", uid);
    for (var s : rows) {
      boolean dup =
          active(s)
              && rows.stream()
                  .anyMatch(
                      t ->
                          active(t)
                              && !t.get("id").equals(s.get("id"))
                              && t.get("category").equals(s.get("category")));
      s.put("monthly", monthly(s));
      LocalDate periodEnd = date(s.get("next_renewal_date"));
      String cycle = (String) s.get("billing_cycle");
      LocalDate periodStart =
          Finance.renewal(
              periodEnd,
              cycle,
              (Integer) s.get("custom_interval"),
              s.get("renewal_anchor_day") == null
                  ? periodEnd.getDayOfMonth()
                  : (Integer) s.get("renewal_anchor_day"),
              false);
      long sessions =
          db.queryForObject(
              "select count(*) from usage_logs where subscription_id=? and usage_date>=? and"
                  + " usage_date<?",
              Long.class,
              s.get("id"),
              periodStart,
              periodEnd);
      s.put("periodSessions", sessions);
      s.put("periodStart", periodStart);
      s.put("periodEnd", periodEnd);
      s.put(
          "costPerUse",
          sessions == 0
              ? null
              : ((BigDecimal) s.get("amount"))
                  .divide(BigDecimal.valueOf(sessions), 2, RoundingMode.HALF_UP));
      s.put(
          "risk",
          Finance.risk(
              date(s.get("last_used_date")),
              (String) s.get("usage_frequency"),
              dup,
              monthly(s),
              date(s.get("next_renewal_date")),
              LocalDate.now()));
    }
    return rows;
  }

  @GetMapping("/subscriptions")
  List<Map<String, Object>> list(HttpServletRequest req) {
    return subs(user(req));
  }

  @GetMapping("/subscriptions/{id}")
  Map<String, Object> get(@PathVariable UUID id, HttpServletRequest req) {
    return own(user(req), id);
  }

  void validate(Subscription s) {
    if (s.billingCycle() == null
        || s.status() == null
        || s.usageFrequency() == null
        || s.currency() == null)
      throw new ResponseStatusException(
          HttpStatus.BAD_REQUEST, "Currency, cycle, status and usage frequency are required");
    if (s.nextRenewalDate().isBefore(s.startDate()))
      throw new ResponseStatusException(
          HttpStatus.BAD_REQUEST, "Renewal must follow the start date");
    if (s.billingCycle().equals("Custom") && s.customInterval() == null)
      throw new ResponseStatusException(
          HttpStatus.BAD_REQUEST, "Custom cycle requires interval in days");
    if (s.cancellationUrl() != null && !s.cancellationUrl().isBlank())
      try {
        var u = java.net.URI.create(s.cancellationUrl());
        if (!"https".equals(u.getScheme()) || u.getHost() == null)
          throw new IllegalArgumentException();
      } catch (Exception e) {
        throw new ResponseStatusException(
            HttpStatus.BAD_REQUEST, "Cancellation URL must be an HTTPS address");
      }
  }

  @PostMapping("/subscriptions")
  Map<String, Object> add(@Valid @RequestBody Subscription s, HttpServletRequest req) {
    UUID uid = user(req), id = UUID.randomUUID();
    validate(s);
    db.update(
        "insert into"
            + " subscriptions(id,user_id,name,provider,category,amount,currency,billing_cycle,custom_interval,start_date,next_renewal_date,last_used_date,usage_frequency,auto_renew,payment_method_label,cancellation_url,status,notes,reminder_days)"
            + " values(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
        id,
        uid,
        s.name(),
        s.provider(),
        s.category(),
        s.amount(),
        s.currency(),
        s.billingCycle(),
        s.customInterval(),
        s.startDate(),
        s.nextRenewalDate(),
        s.lastUsedDate(),
        s.usageFrequency(),
        s.autoRenew(),
        s.paymentMethodLabel(),
        s.cancellationUrl(),
        s.status(),
        s.notes(),
        s.reminderDays() == null ? 3 : s.reminderDays());
    db.update(
        "update subscriptions set renewal_anchor_day=extract(day from next_renewal_date) where id=?"
            + " and user_id=?",
        id,
        uid);
    return own(uid, id);
  }

  @PutMapping("/subscriptions/{id}")
  Map<String, Object> edit(
      @PathVariable UUID id, @Valid @RequestBody Subscription s, HttpServletRequest req) {
    UUID uid = user(req);
    own(uid, id);
    validate(s);
    db.update(
        "update subscriptions set"
            + " name=?,provider=?,category=?,amount=?,currency=?,billing_cycle=?,custom_interval=?,start_date=?,next_renewal_date=?,last_used_date=?,usage_frequency=?,auto_renew=?,payment_method_label=?,cancellation_url=?,status=?,notes=?,reminder_days=?"
            + " where id=? and user_id=?",
        s.name(),
        s.provider(),
        s.category(),
        s.amount(),
        s.currency(),
        s.billingCycle(),
        s.customInterval(),
        s.startDate(),
        s.nextRenewalDate(),
        s.lastUsedDate(),
        s.usageFrequency(),
        s.autoRenew(),
        s.paymentMethodLabel(),
        s.cancellationUrl(),
        s.status(),
        s.notes(),
        s.reminderDays() == null ? 3 : s.reminderDays(),
        id,
        uid);
    db.update(
        "update subscriptions set renewal_anchor_day=extract(day from next_renewal_date) where id=?"
            + " and user_id=?",
        id,
        uid);
    return own(uid, id);
  }

  @DeleteMapping("/subscriptions/{id}")
  void delete(@PathVariable UUID id, HttpServletRequest req) {
    UUID uid = user(req);
    own(uid, id);
    db.update("delete from subscriptions where id=? and user_id=?", id, uid);
  }

  record State(
      @Pattern(regexp = "Active|Trial|Paused|Cancelled|Expired|Archived") @NotNull String status) {}

  @PatchMapping("/subscriptions/{id}/status")
  void status(@PathVariable UUID id, @Valid @RequestBody State s, HttpServletRequest req) {
    UUID uid = user(req);
    own(uid, id);
    db.update("update subscriptions set status=? where id=? and user_id=?", s.status(), id, uid);
  }

  record Usage(@NotNull @PastOrPresent LocalDate usageDate, @Min(0) Integer durationMinutes) {}

  @PostMapping("/subscriptions/{id}/usage")
  @Transactional
  void usage(@PathVariable UUID id, @Valid @RequestBody Usage u, HttpServletRequest req) {
    UUID uid = user(req);
    own(uid, id);
    db.update(
        "insert into usage_logs(id,subscription_id,usage_date,duration_minutes)values(?,?,?,?)",
        UUID.randomUUID(),
        id,
        u.usageDate(),
        u.durationMinutes());
    db.update(
        "update subscriptions set last_used_date=greatest(last_used_date,?) where id=?",
        u.usageDate(),
        id);
  }

  @GetMapping("/subscriptions/{id}/usage")
  List<Map<String, Object>> usageHistory(@PathVariable UUID id, HttpServletRequest req) {
    own(user(req), id);
    return db.queryForList(
        "select * from usage_logs where subscription_id=? order by usage_date desc", id);
  }

  @GetMapping("/dashboard/summary")
  Map<String, Object> summary(HttpServletRequest req) {
    UUID uid = user(req);
    var all = subs(uid);
    var active = all.stream().filter(this::active).toList();
    var total = active.stream().map(this::monthly).reduce(BigDecimal.ZERO, BigDecimal::add);
    var potential =
        active.stream()
            .filter(s -> (int) ((Map<?, ?>) s.get("risk")).get("score") >= 60)
            .map(this::monthly)
            .reduce(BigDecimal.ZERO, BigDecimal::add);
    return Map.of(
        "monthly",
        total,
        "annual",
        total.multiply(BigDecimal.valueOf(12)),
        "active",
        active.size(),
        "potential",
        potential,
        "budget",
        profile(uid).get("budget"),
        "emailConfigured",
        !smtpHost.isBlank());
  }

  @GetMapping("/waste/analysis")
  List<Map<String, Object>> waste(HttpServletRequest req) {
    return subs(user(req)).stream()
        .filter(s -> active(s) || "Trial".equals(s.get("status")))
        .toList();
  }

  record Simulation(@NotNull List<UUID> ids) {}

  @PostMapping("/waste/simulate")
  Map<String, Object> simulate(@Valid @RequestBody Simulation input, HttpServletRequest req) {
    var all = subs(user(req)).stream().filter(this::active).toList();
    var before = all.stream().map(this::monthly).reduce(BigDecimal.ZERO, BigDecimal::add);
    var savings =
        all.stream()
            .filter(s -> input.ids().contains(s.get("id")))
            .map(this::monthly)
            .reduce(BigDecimal.ZERO, BigDecimal::add);
    return Map.of(
        "before",
        before,
        "after",
        before.subtract(savings),
        "monthly",
        savings,
        "annual",
        savings.multiply(BigDecimal.valueOf(12)));
  }

  record Review(@NotNull @FutureOrPresent LocalDate reviewAfter) {}

  @PostMapping("/subscriptions/{id}/review")
  void review(@PathVariable UUID id, @Valid @RequestBody Review input, HttpServletRequest req) {
    UUID uid = user(req);
    own(uid, id);
    db.update(
        "update subscriptions set review_after=? where id=? and user_id=?",
        input.reviewAfter(),
        id,
        uid);
  }

  @GetMapping("/budgets/history")
  List<Map<String, Object>> budgetHistory(HttpServletRequest req) {
    return db.queryForList(
        "select * from budget_history where user_id=? order by recorded_at desc", user(req));
  }

  @GetMapping("/analytics/payments-export")
  ResponseEntity<String> paymentsExport(HttpServletRequest req) {
    var csv = new StringBuilder("Subscription,Amount,Currency,Date,Reference\r\n");
    for (var p : payments(req)) {
      for (String k :
          List.of("name", "amount", "currency", "payment_date", "transaction_reference")) {
        String v = String.valueOf(p.get(k));
        if (v.matches("^[=+@\\-\\t\\r].*")) v = "'" + v;
        csv.append('"').append(v.replace("\"", "\"\"")).append("\",");
      }
      csv.setLength(csv.length() - 1);
      csv.append("\r\n");
    }
    return ResponseEntity.ok()
        .header("Content-Disposition", "attachment; filename=subsave-payments.csv")
        .contentType(MediaType.parseMediaType("text/csv"))
        .body(csv.toString());
  }

  @GetMapping("/dashboard/activity")
  List<Map<String, Object>> activity(HttpServletRequest req) {
    return db.queryForList(
        "select * from activity_logs where user_id=? order by created_at desc limit 20", user(req));
  }

  @GetMapping("/dashboard/recommendations")
  List<Map<String, Object>> recommendations(HttpServletRequest req) {
    return subs(user(req)).stream()
        .filter(s -> active(s) && (int) ((Map<?, ?>) s.get("risk")).get("score") >= 30)
        .sorted(
            (a, b) ->
                Integer.compare(
                    (int) ((Map<?, ?>) b.get("risk")).get("score"),
                    (int) ((Map<?, ?>) a.get("risk")).get("score")))
        .toList();
  }

  @GetMapping("/waste/duplicates")
  List<Map<String, Object>> duplicates(HttpServletRequest req) {
    var all = subs(user(req)).stream().filter(this::active).toList();
    return all.stream()
        .filter(
            s -> all.stream().filter(t -> t.get("category").equals(s.get("category"))).count() > 1)
        .toList();
  }

  @GetMapping("/waste/health-score")
  Map<String, Object> health(HttpServletRequest req) {
    var all = subs(user(req)).stream().filter(this::active).toList();
    return Map.of(
        "health",
        all.isEmpty()
            ? 100
            : 100
                - all.stream()
                    .mapToInt(s -> (int) ((Map<?, ?>) s.get("risk")).get("score"))
                    .average()
                    .orElse(0));
  }

  @PostMapping("/waste/analyze")
  List<Map<String, Object>> analyze(HttpServletRequest req) {
    return waste(req);
  }

  @GetMapping("/analytics/categories")
  Map<String, BigDecimal> categories(HttpServletRequest req) {
    var result = new LinkedHashMap<String, BigDecimal>();
    subs(user(req)).stream()
        .filter(this::active)
        .forEach(s -> result.merge((String) s.get("category"), monthly(s), BigDecimal::add));
    return result;
  }

  @GetMapping("/analytics/yearly")
  List<Map<String, Object>> yearly(HttpServletRequest req) {
    return db.queryForList(
        "select extract(year from payment_date) as year,sum(amount) as amount from payment_history"
            + " where user_id=? group by 1 order by 1",
        user(req));
  }

  @GetMapping("/analytics/savings")
  List<Map<String, Object>> savings(HttpServletRequest req) {
    return db.queryForList(
        "select to_char(savings_date,'YYYY-MM') as month,sum(amount) as amount from savings_history"
            + " where user_id=? group by 1 order by 1",
        user(req));
  }

  @GetMapping("/calendar/renewals")
  List<Map<String, Object>> calendar(HttpServletRequest req) {
    return subs(user(req)).stream()
        .filter(s -> active(s) || "Trial".equals(s.get("status")))
        .toList();
  }

  @GetMapping("/notifications")
  List<Map<String, Object>> notifications(HttpServletRequest req) {
    return db.queryForList(
        "select * from notifications where user_id=? order by created_at desc", user(req));
  }

  @PatchMapping("/notifications/read-all")
  void readAll(HttpServletRequest req) {
    db.update("update notifications set is_read=true where user_id=?", user(req));
  }

  @PatchMapping("/notifications/{id}/read")
  void read(@PathVariable UUID id, HttpServletRequest req) {
    db.update("update notifications set is_read=true where id=? and user_id=?", id, user(req));
  }

  @DeleteMapping("/notifications/{id}")
  void removeNotification(@PathVariable UUID id, HttpServletRequest req) {
    db.update("delete from notifications where id=? and user_id=?", id, user(req));
  }

  record Goal(
      @NotBlank @Size(max = 120) String goalName,
      @NotNull @DecimalMin("0.01") BigDecimal targetAmount,
      @NotNull @FutureOrPresent LocalDate targetDate) {}

  @GetMapping("/goals")
  List<Map<String, Object>> goals(HttpServletRequest req) {
    return db.queryForList("select * from savings_goals where user_id=?", user(req));
  }

  @PostMapping("/goals")
  void goal(@Valid @RequestBody Goal g, HttpServletRequest req) {
    db.update(
        "insert into"
            + " savings_goals(id,user_id,goal_name,target_amount,target_date)values(?,?,?,?,?)",
        UUID.randomUUID(),
        user(req),
        g.goalName(),
        g.targetAmount(),
        g.targetDate());
  }

  @DeleteMapping("/goals/{id}")
  void deleteGoal(@PathVariable UUID id, HttpServletRequest req) {
    db.update("delete from savings_goals where id=? and user_id=?", id, user(req));
  }

  record Payment(
      @NotNull UUID subscriptionId,
      @NotNull @DecimalMin("0.01") BigDecimal amount,
      @NotNull @PastOrPresent LocalDate paymentDate,
      @Size(max = 200) String transactionReference) {}

  @GetMapping("/payments")
  List<Map<String, Object>> payments(HttpServletRequest req) {
    return db.queryForList(
        "select p.*,s.name from payment_history p left join subscriptions s on"
            + " s.id=p.subscription_id where p.user_id=? order by payment_date desc",
        user(req));
  }

  @PostMapping("/payments")
  void payment(@Valid @RequestBody Payment p, HttpServletRequest req) {
    UUID uid = user(req);
    own(uid, p.subscriptionId());
    db.update(
        "insert into"
            + " payment_history(id,user_id,subscription_id,amount,payment_date,transaction_reference)"
            + " values(?,?,?,?,?,?)",
        UUID.randomUUID(),
        uid,
        p.subscriptionId(),
        p.amount(),
        p.paymentDate(),
        p.transactionReference());
  }

  @DeleteMapping("/payments/{id}")
  void deletePayment(@PathVariable UUID id, HttpServletRequest req) {
    db.update("delete from payment_history where id=? and user_id=?", id, user(req));
  }

  @GetMapping("/analytics/monthly")
  List<Map<String, Object>> monthlyHistory(HttpServletRequest req) {
    return db.queryForList(
        "select to_char(payment_date,'YYYY-MM') as month,sum(amount) as amount from payment_history"
            + " where user_id=? group by 1 order by 1",
        user(req));
  }

  @GetMapping("/analytics/export")
  ResponseEntity<String> export(HttpServletRequest req) {
    var csv =
        new StringBuilder("Name,Category,Amount,Currency,Billing cycle,Status,Next renewal\r\n");
    for (var s : subs(user(req))) {
      for (String key :
          List.of(
              "name",
              "category",
              "amount",
              "currency",
              "billing_cycle",
              "status",
              "next_renewal_date")) {
        String v = String.valueOf(s.get(key));
        if (v.matches("^[=+@\\-\\t\\r].*")) v = "'" + v;
        csv.append('"').append(v.replace("\"", "\"\"")).append("\",");
      }
      csv.setLength(csv.length() - 1);
      csv.append("\r\n");
    }
    return ResponseEntity.ok()
        .header("Content-Disposition", "attachment; filename=subsave-subscriptions.csv")
        .contentType(MediaType.parseMediaType("text/csv"))
        .body(csv.toString());
  }

  @GetMapping("/user/export")
  Map<String, Object> exportAccount(HttpServletRequest req) {
    UUID uid = user(req);
    return Map.of(
        "profile",
        profile(uid),
        "subscriptions",
        subs(uid),
        "payments",
        payments(req),
        "goals",
        goals(req),
        "activity",
        activity(req),
        "budgetHistory",
        budgetHistory(req),
        "notifications",
        notifications(req),
        "savings",
        db.queryForList("select * from savings_history where user_id=?", uid),
        "usage",
        db.queryForList(
            "select u.* from usage_logs u join subscriptions s on s.id=u.subscription_id where"
                + " s.user_id=?",
            uid));
  }

  @Scheduled(fixedDelay = 60000)
  @Transactional
  public void reminders() {
    for (var service :
        db.queryForList(
            "select * from subscriptions where status='Active' and auto_renew=true and"
                + " next_renewal_date<current_date")) {
      LocalDate next = date(service.get("next_renewal_date"));
      int anchor =
          service.get("renewal_anchor_day") == null
              ? next.getDayOfMonth()
              : (Integer) service.get("renewal_anchor_day");
      while (next.isBefore(LocalDate.now()))
        next =
            Finance.renewal(
                next,
                (String) service.get("billing_cycle"),
                (Integer) service.get("custom_interval"),
                anchor,
                true);
      db.update("update subscriptions set next_renewal_date=? where id=?", next, service.get("id"));
    }
    for (var service :
        db.queryForList("select * from subscriptions where review_after<=current_date")) {
      db.update(
          "insert into"
              + " notifications(id,user_id,subscription_id,title,message,notification_type)values(?,?,?,?,?,?)",
          UUID.randomUUID(),
          service.get("user_id"),
          service.get("id"),
          "Time to review " + service.get("name"),
          "Check your recorded usage and decide whether this service still works for you.",
          "Review");
      db.update("update subscriptions set review_after=null where id=?", service.get("id"));
    }
    for (var account :
        db.queryForList(
            "select u.id,u.budget,coalesce(sum(case s.billing_cycle when 'Weekly' then"
                + " s.amount*52/12 when 'Quarterly' then s.amount/3 when 'Half-yearly' then"
                + " s.amount/6 when 'Yearly' then s.amount/12 when 'Custom' then"
                + " s.amount*365/(s.custom_interval::numeric*12) else s.amount end),0) as spending"
                + " from users u left join subscriptions s on s.user_id=u.id and s.status='Active'"
                + " where u.budget>0 group by u.id")) {
      var budget = (BigDecimal) account.get("budget");
      var spending = (BigDecimal) account.get("spending");
      if (spending.compareTo(budget) >= 0
          && db.update(
                  "insert into notification_events(user_id,event_key) values(?,?) on conflict do"
                      + " nothing",
                  account.get("id"),
                  "budget-" + YearMonth.now())
              > 0)
        db.update(
            "insert into"
                + " notifications(id,user_id,title,message,notification_type)values(?,?,?,?,?)",
            UUID.randomUUID(),
            account.get("id"),
            "Your monthly budget needs a review",
            "Estimated recurring spending exceeds or meets your monthly budget. Review your"
                + " subscriptions to find room.",
            "Budget");
    }

    db.update("delete from sessions where expires_at < now()");
    var rows =
        db.queryForList(
            "select * from subscriptions where status in ('Active','Trial') and"
                + " next_renewal_date-current_date=reminder_days");
    for (var s : rows) {
      int count =
          db.update(
              "insert into"
                  + " reminder_delivery_logs(subscription_id,renewal_date,reminder_interval,channel)values(?,?,?,'in_app')"
                  + " on conflict do nothing",
              s.get("id"),
              s.get("next_renewal_date"),
              s.get("reminder_days"));
      if (count > 0)
        db.update(
            "insert into"
                + " notifications(id,user_id,subscription_id,title,message,notification_type)values(?,?,?,?,?,?)",
            UUID.randomUUID(),
            s.get("user_id"),
            s.get("id"),
            s.get("name") + " renews soon",
            "Review your " + s.get("amount") + " INR renewal on " + s.get("next_renewal_date"),
            "Trial".equals(s.get("status")) ? "Trial expiration" : "Renewal");
      var prefs =
          db.queryForMap("select email,email_reminders from users where id=?", s.get("user_id"));
      if (Boolean.TRUE.equals(prefs.get("email_reminders")) && mail.configured()) {
        int claim =
            db.update(
                "insert into"
                    + " reminder_delivery_logs(subscription_id,renewal_date,reminder_interval,channel,delivery_status)values(?,?,?,'email','pending')"
                    + " on conflict do nothing",
                s.get("id"),
                s.get("next_renewal_date"),
                s.get("reminder_days"));
        if (claim > 0) {
          try {
            mail.send(
                (String) prefs.get("email"),
                "Your " + s.get("name") + " subscription renews soon",
                "Your subscription of "
                    + s.get("amount")
                    + " INR is scheduled to renew on "
                    + s.get("next_renewal_date")
                    + ". Review your recorded usage before renewal. SubSave does not cancel"
                    + " services automatically.");
            db.update(
                "update reminder_delivery_logs set delivery_status='sent' where subscription_id=?"
                    + " and renewal_date=? and reminder_interval=? and channel='email'",
                s.get("id"),
                s.get("next_renewal_date"),
                s.get("reminder_days"));
          } catch (Exception ex) {
            db.update(
                "update reminder_delivery_logs set delivery_status='failed' where subscription_id=?"
                    + " and renewal_date=? and reminder_interval=? and channel='email'",
                s.get("id"),
                s.get("next_renewal_date"),
                s.get("reminder_days"));
            org.slf4j.LoggerFactory.getLogger(Api.class)
                .warn("Renewal email delivery failed for subscription {}", s.get("id"));
          }
        }
      }
    }
  }
}
