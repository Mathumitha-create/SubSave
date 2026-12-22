package com.subsave.controller;

import jakarta.servlet.http.*;
import java.math.*;
import java.time.*;
import java.util.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/auth")
public class DemoController {
  final Api api;
  final boolean enabled;

  public DemoController(Api api, @Value("${DEMO_ENABLED:false}") boolean enabled) {
    this.api = api;
    this.enabled = enabled;
  }

  @PostMapping("/demo")
  @Transactional
  Map<String, Object> demo(HttpServletRequest req, HttpServletResponse res) {
    api.limit(req);
    if (!enabled)
      throw new ResponseStatusException(
          HttpStatus.NOT_FOUND,
          "Demo mode is disabled. Create your personal account to get started.");
    UUID uid = UUID.randomUUID();
    api.database()
        .update(
            "insert into users(id,full_name,email,password_hash,budget,is_demo)"
                + " values(?,?,?,?,?,true)",
            uid,
            "Alex Morgan",
            "demo-" + uid + "@example.invalid",
            api.passwordEncoder().encode(UUID.randomUUID().toString()),
            new BigDecimal("5000"));
    String[][] services = {
      {"Netflix", "Entertainment", "649", "Monthly", "Rarely", "35"},
      {"Spotify", "Music", "119", "Monthly", "Frequently", "1"},
      {"Amazon Prime", "Entertainment", "1499", "Yearly", "Occasionally", "12"},
      {"Canva", "Productivity", "499", "Monthly", "Rarely", "31"},
      {"Gym Membership", "Fitness", "999", "Monthly", "Rarely", "40"},
      {"Google One", "Cloud Storage", "130", "Monthly", "Unknown", ""},
      {"ChatGPT", "Software", "1999", "Monthly", "Frequently", "0"},
      {"YouTube Premium", "Entertainment", "149", "Monthly", "Frequently", "2"}
    };
    int i = 0;
    for (String[] s : services) {
      UUID id = UUID.randomUUID();
      LocalDate renewal = LocalDate.now().plusDays(i++ % 6 + 1);
      api.database()
          .update(
              "insert into"
                  + " subscriptions(id,user_id,name,provider,category,amount,billing_cycle,start_date,next_renewal_date,last_used_date,usage_frequency,status,payment_method_label)values(?,?,?,?,?,?,?,?,?,?,?,?,?)",
              id,
              uid,
              s[0],
              s[0],
              s[1],
              new BigDecimal(s[2]),
              s[3],
              LocalDate.now().minusMonths(8),
              renewal,
              s[5].isEmpty() ? null : LocalDate.now().minusDays(Integer.parseInt(s[5])),
              s[4],
              "Active",
              "Personal card");
      for (int j = 0; j < 6; j++)
        if (s[3].equals("Monthly"))
          api.database()
              .update(
                  "insert into"
                      + " payment_history(id,user_id,subscription_id,amount,payment_date,transaction_reference)values(?,?,?,?,?,?)",
                  UUID.randomUUID(),
                  uid,
                  id,
                  new BigDecimal(s[2]),
                  LocalDate.now().minusMonths(j).minusDays(2),
                  "Illustrative demo payment");
    }
    api.database()
        .update(
            "insert into"
                + " subscriptions(id,user_id,name,category,amount,billing_cycle,start_date,next_renewal_date,usage_frequency,status,auto_renew)values(?,?,?,?,?,?,?,?,?,?,?)",
            UUID.randomUUID(),
            uid,
            "Coursera",
            "Education",
            new BigDecimal("2999"),
            "Monthly",
            LocalDate.now().minusDays(10),
            LocalDate.now().plusDays(3),
            "Unknown",
            "Trial",
            true);
    api.database()
        .update(
            "insert into"
                + " savings_goals(id,user_id,goal_name,target_amount,target_date)values(?,?,?,?,?)",
            UUID.randomUUID(),
            uid,
            "A weekend away",
            new BigDecimal("10000"),
            LocalDate.now().plusMonths(6));
    api.session(uid, res);
    return api.profile(uid);
  }
}
