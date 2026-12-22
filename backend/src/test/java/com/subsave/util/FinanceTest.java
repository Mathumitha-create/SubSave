package com.subsave.util;

import static org.junit.jupiter.api.Assertions.*;

import java.math.BigDecimal;
import java.time.LocalDate;
import org.junit.jupiter.api.Test;

class FinanceTest {
  @Test
  void annualNormalization() {
    assertEquals(new BigDecimal("100.00"), Finance.monthly(new BigDecimal("1200"), "Yearly", null));
    assertEquals(
        new BigDecimal("300.00"), Finance.monthly(new BigDecimal("900"), "Quarterly", null));
    assertEquals(new BigDecimal("433.33"), Finance.monthly(new BigDecimal("100"), "Weekly", null));
  }

  @Test
  void unknownUsageIsNotInactivity() {
    var now = LocalDate.now();
    assertEquals(
        0,
        Finance.risk(null, "Unknown", false, BigDecimal.TEN, now.plusDays(10), now).get("score"));
  }

  @Test
  void inactivityIsExclusiveAndScoreIsCapped() {
    var now = LocalDate.now();
    assertEquals(
        50,
        Finance.risk(now.minusDays(35), "Unknown", false, BigDecimal.TEN, now.plusDays(10), now)
            .get("score"));
    assertEquals(
        100,
        Finance.risk(now.minusDays(35), "Rarely", true, new BigDecimal("1999"), now, now)
            .get("score"));
  }

  @Test
  void pastRenewalIsNotUpcoming() {
    var now = LocalDate.now();
    assertEquals(
        0,
        Finance.risk(now, "Frequently", false, BigDecimal.TEN, now.minusDays(1), now).get("score"));
  }

  @Test
  void monthEndAndLeapRenewals() {
    assertEquals(
        LocalDate.of(2028, 2, 29),
        Finance.renewal(LocalDate.of(2028, 1, 31), "Monthly", null, 31, true));
    assertEquals(
        LocalDate.of(2028, 3, 31),
        Finance.renewal(LocalDate.of(2028, 2, 29), "Monthly", null, 31, true));
    assertEquals(
        LocalDate.of(2027, 2, 28),
        Finance.renewal(LocalDate.of(2028, 2, 29), "Yearly", null, 29, false));
  }
}
