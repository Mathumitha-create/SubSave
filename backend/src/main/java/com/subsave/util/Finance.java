package com.subsave.util;

import java.math.*;
import java.time.*;
import java.time.temporal.ChronoUnit;
import java.util.*;

public final class Finance {
  public static BigDecimal monthly(BigDecimal amount, String cycle, Integer interval) {
    return switch (cycle) {
      case "Weekly" ->
          amount
              .multiply(new BigDecimal("52"))
              .divide(new BigDecimal("12"), 2, RoundingMode.HALF_UP);
      case "Quarterly" -> amount.divide(new BigDecimal("3"), 2, RoundingMode.HALF_UP);
      case "Half-yearly" -> amount.divide(new BigDecimal("6"), 2, RoundingMode.HALF_UP);
      case "Yearly" -> amount.divide(new BigDecimal("12"), 2, RoundingMode.HALF_UP);
      case "Custom" ->
          amount
              .multiply(new BigDecimal("365"))
              .divide(
                  BigDecimal.valueOf((interval == null ? 30 : interval) * 12L),
                  2,
                  RoundingMode.HALF_UP);
      default -> amount;
    };
  }

  public static Map<String, Object> risk(
      LocalDate last,
      String frequency,
      boolean duplicate,
      BigDecimal monthly,
      LocalDate renewal,
      LocalDate today) {
    int score = 0;
    var reasons = new ArrayList<String>();
    if (last == null)
      reasons.add("Usage is unknown. Record a check-in for a more informed review.");
    else {
      long days = ChronoUnit.DAYS.between(last, today);
      int n = days >= 30 ? 50 : days >= 15 ? 30 : days >= 7 ? 15 : 0;
      score += n;
      if (n > 0) reasons.add(days + " days since recorded usage (+" + n + ")");
    }
    if ("Rarely".equals(frequency)) {
      score += 20;
      reasons.add("Self-reported rare usage (+20)");
    }
    if (duplicate) {
      score += 15;
      reasons.add("Another active service shares this category; review overlap (+15)");
    }
    if (monthly.compareTo(new BigDecimal("1000")) >= 0) {
      score += 10;
      reasons.add("Monthly cost is at least ₹1,000 (+10)");
    }
    long days = ChronoUnit.DAYS.between(today, renewal);
    if (days >= 0 && days <= 3) {
      score += 5;
      reasons.add("Renewal within three days (+5)");
    }
    score = Math.min(score, 100);
    return Map.of(
        "score",
        score,
        "level",
        score >= 80 ? "Critical" : score >= 60 ? "High" : score >= 30 ? "Medium" : "Low",
        "reasons",
        reasons);
  }

  public static LocalDate renewal(
      LocalDate current, String cycle, Integer custom, int anchor, boolean forward) {
    int sign = forward ? 1 : -1;
    if ("Weekly".equals(cycle)) return current.plusDays(sign * 7L);
    if ("Custom".equals(cycle))
      return current.plusDays(sign * (long) (custom == null ? 30 : custom));
    int months =
        switch (cycle) {
          case "Quarterly" -> 3;
          case "Half-yearly" -> 6;
          case "Yearly" -> 12;
          default -> 1;
        };
    LocalDate target = current.plusMonths(sign * months);
    return target.withDayOfMonth(Math.min(anchor, target.lengthOfMonth()));
  }
}
