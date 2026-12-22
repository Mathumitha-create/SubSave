package com.subsave.controller;

import com.subsave.util.Finance;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.math.*;
import java.time.*;
import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/savings")
public class SavingsController {
  final Api api;

  public SavingsController(Api api) {
    this.api = api;
  }

  record Saving(
      @NotNull UUID subscriptionId,
      UUID goalId,
      @NotNull @DecimalMin("0.01") BigDecimal amount,
      @NotNull @PastOrPresent LocalDate savingsDate,
      @NotBlank @Size(max = 500) String reason) {}

  @GetMapping
  List<Map<String, Object>> list(HttpServletRequest req) {
    return api.database()
        .queryForList(
            "select * from savings_history where user_id=? order by savings_date desc",
            api.user(req));
  }

  @PostMapping
  @Transactional
  void record(@Valid @RequestBody Saving s, HttpServletRequest req) {
    UUID uid = api.user(req);
    var sub = api.own(uid, s.subscriptionId());
    if (!"Cancelled".equals(sub.get("status")))
      throw new ResponseStatusException(
          HttpStatus.BAD_REQUEST,
          "Only confirmed cancelled subscriptions can have avoided renewal savings");
    if (s.savingsDate().isBefore(api.date(sub.get("next_renewal_date"))))
      throw new ResponseStatusException(
          HttpStatus.BAD_REQUEST, "Avoided renewal must be on or after the scheduled renewal date");
    LocalDate scheduled = api.date(sub.get("next_renewal_date"));
    int anchor =
        sub.get("renewal_anchor_day") == null
            ? scheduled.getDayOfMonth()
            : (Integer) sub.get("renewal_anchor_day");
    while (scheduled.isBefore(s.savingsDate()))
      scheduled =
          Finance.renewal(
              scheduled,
              (String) sub.get("billing_cycle"),
              (Integer) sub.get("custom_interval"),
              anchor,
              true);
    if (!scheduled.equals(s.savingsDate()))
      throw new ResponseStatusException(
          HttpStatus.BAD_REQUEST, "Savings date must match an actual scheduled billing date");
    if (s.amount().compareTo((BigDecimal) sub.get("amount")) > 0)
      throw new ResponseStatusException(
          HttpStatus.BAD_REQUEST, "Savings cannot exceed one billing period amount");
    if (s.goalId() != null
        && api.database()
            .queryForList("select id from savings_goals where id=? and user_id=?", s.goalId(), uid)
            .isEmpty()) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Goal not found");
    api.database()
        .update(
            "insert into"
                + " savings_history(id,user_id,subscription_id,goal_id,amount,savings_date,reason)values(?,?,?,?,?,?,?)",
            UUID.randomUUID(),
            uid,
            s.subscriptionId(),
            s.goalId(),
            s.amount(),
            s.savingsDate(),
            s.reason());
    if (s.goalId() != null)
      api.database()
          .update(
              "update savings_goals set saved_amount=saved_amount+? where id=? and user_id=?",
              s.amount(),
              s.goalId(),
              uid);
  }
}
