package com.subsave.integration;

import static org.junit.jupiter.api.Assertions.*;

import com.fasterxml.jackson.databind.*;
import com.subsave.controller.Api;
import io.zonky.test.db.postgres.embedded.EmbeddedPostgres;
import java.net.*;
import java.net.http.*;
import java.util.*;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
class WorkflowTest {
  static EmbeddedPostgres pg;

  static {
    try {
      pg = EmbeddedPostgres.builder().setPort(0).start();
    } catch (Exception e) {
      throw new RuntimeException(e);
    }
  }

  @DynamicPropertySource
  static void props(DynamicPropertyRegistry r) {
    r.add("spring.datasource.url", () -> pg.getJdbcUrl("postgres", "postgres"));
    r.add("spring.datasource.username", () -> "postgres");
    r.add("spring.datasource.password", () -> "postgres");
    r.add("DEMO_ENABLED", () -> "true");
    r.add("JWT_SECRET", () -> "integration-test-only-secret-at-least-32-bytes");
  }

  @LocalServerPort int port;
  @Autowired ObjectMapper json;
  @Autowired Api api;

  class Client {
    final HttpClient http;

    Client() {
      http =
          HttpClient.newBuilder()
              .cookieHandler(new CookieManager(null, CookiePolicy.ACCEPT_ALL))
              .build();
    }

    HttpResponse<String> call(String method, String path, Object body) throws Exception {
      var b =
          HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/api" + path))
              .header("Origin", "http://localhost:5173")
              .header("X-Requested-With", "XMLHttpRequest");
      if (body != null) b.header("Content-Type", "application/json");
      return http.send(
          b.method(
                  method,
                  body == null
                      ? HttpRequest.BodyPublishers.noBody()
                      : HttpRequest.BodyPublishers.ofString(json.writeValueAsString(body)))
              .build(),
          HttpResponse.BodyHandlers.ofString());
    }

    JsonNode data(HttpResponse<String> r) throws Exception {
      return json.readTree(r.body());
    }
  }

  Client register() throws Exception {
    var c = new Client();
    var r =
        c.call(
            "POST",
            "/auth/register",
            Map.of(
                "fullName",
                "Test Person",
                "email",
                UUID.randomUUID() + "@example.test",
                "password",
                "a-long-password-123"));
    assertEquals(200, r.statusCode(), r.body());
    var cookies =
        ((CookieManager) c.http.cookieHandler().orElseThrow()).getCookieStore().getCookies();
    String rawRefresh =
        cookies.stream()
            .filter(cookie -> cookie.getName().equals("subsave_session"))
            .findFirst()
            .orElseThrow()
            .getValue();
    assertEquals(
        0,
        api.database()
            .queryForObject(
                "select count(*) from sessions where token=?", Integer.class, rawRefresh));
    return c;
  }

  Map<String, Object> subscription(String name) {
    var m = new HashMap<String, Object>();
    m.put("name", name);
    m.put("provider", name);
    m.put("category", "Entertainment");
    m.put("amount", 1200);
    m.put("currency", "INR");
    m.put("billingCycle", "Yearly");
    m.put("startDate", java.time.LocalDate.now().minusMonths(2).toString());
    m.put("nextRenewalDate", java.time.LocalDate.now().plusDays(3).toString());
    m.put("usageFrequency", "Unknown");
    m.put("autoRenew", true);
    m.put("status", "Active");
    m.put("reminderDays", 3);
    return m;
  }

  @Test
  void fullWorkflowAndIsolation() throws Exception {
    var a = register();
    var b = register();
    var create = a.call("POST", "/subscriptions", subscription("Netflix"));
    assertEquals(200, create.statusCode(), create.body());
    String id = a.data(create).get("id").asText();
    assertEquals(404, b.call("GET", "/subscriptions/" + id, null).statusCode());
    assertEquals(404, b.call("DELETE", "/subscriptions/" + id, null).statusCode());
    assertEquals(
        404,
        b.call(
                "POST",
                "/subscriptions/" + id + "/usage",
                Map.of("usageDate", java.time.LocalDate.now().toString()))
            .statusCode());
    var summary = a.data(a.call("GET", "/dashboard/summary", null));
    assertEquals(100, summary.get("monthly").asInt());
    var rows = a.data(a.call("GET", "/subscriptions", null));
    assertEquals(5, rows.get(0).get("risk").get("score").asInt());
    assertEquals(
        200,
        a.call(
                "POST",
                "/subscriptions/" + id + "/usage",
                Map.of("usageDate", java.time.LocalDate.now().toString(), "durationMinutes", 30))
            .statusCode());
    assertEquals(1, a.data(a.call("GET", "/subscriptions/" + id + "/usage", null)).size());
    var update = subscription("Netflix Updated");
    update.put("amount", 2400);
    assertEquals(200, a.call("PUT", "/subscriptions/" + id, update).statusCode());
    assertEquals(
        200,
        a.call(
                "POST",
                "/payments",
                Map.of(
                    "subscriptionId",
                    id,
                    "amount",
                    2400,
                    "paymentDate",
                    java.time.LocalDate.now().toString()))
            .statusCode());
    assertEquals(1, a.data(a.call("GET", "/payments", null)).size());
    assertEquals(0, b.data(b.call("GET", "/payments", null)).size());
    api.reminders();
    api.reminders();
    assertEquals(1, a.data(a.call("GET", "/notifications", null)).size());
    var sim = a.data(a.call("POST", "/waste/simulate", Map.of("ids", List.of(id))));
    assertEquals(0, sim.get("after").asInt());
    assertEquals(200, a.data(a.call("GET", "/dashboard/summary", null)).get("monthly").asInt());
    assertEquals(
        200,
        a.call("PATCH", "/subscriptions/" + id + "/status", Map.of("status", "Cancelled"))
            .statusCode());
    assertEquals(0, a.data(a.call("GET", "/dashboard/summary", null)).get("monthly").asInt());
    assertEquals(200, a.call("POST", "/auth/refresh", Map.of()).statusCode());
    assertEquals(200, a.call("DELETE", "/subscriptions/" + id, null).statusCode());
    assertEquals(404, a.call("GET", "/subscriptions/" + id, null).statusCode());
    assertEquals(200, a.call("POST", "/auth/logout", Map.of()).statusCode());
    assertEquals(401, a.call("GET", "/user/profile", null).statusCode());
  }

  @Test
  void validationAndNoAccessWithoutAuthentication() throws Exception {
    var c = new Client();
    assertEquals(401, c.call("GET", "/subscriptions", null).statusCode());
    var a = register();
    var invalid = subscription("Invalid");
    invalid.put("amount", -1);
    assertEquals(400, a.call("POST", "/subscriptions", invalid).statusCode());
    invalid = subscription("Bad dates");
    invalid.put("nextRenewalDate", "2000-01-01");
    assertEquals(400, a.call("POST", "/subscriptions", invalid).statusCode());
    invalid = subscription("Unsafe link");
    invalid.put("cancellationUrl", "javascript:alert(1)");
    assertEquals(400, a.call("POST", "/subscriptions", invalid).statusCode());
    assertEquals(0, a.data(a.call("GET", "/subscriptions", null)).size());
  }

  @Test
  void isolatedDemoAndConfirmedSavings() throws Exception {
    var demo = new Client();
    var res = demo.call("POST", "/auth/demo", Map.of());
    assertEquals(200, res.statusCode(), res.body());
    assertTrue(demo.data(res).get("is_demo").asBoolean());
    assertEquals(8, demo.data(demo.call("GET", "/dashboard/summary", null)).get("active").asInt());
    var owner = register();
    var outsider = register();
    var body = subscription("Avoided service");
    body.put("nextRenewalDate", java.time.LocalDate.now().toString());
    var create = owner.call("POST", "/subscriptions", body);
    String sid = owner.data(create).get("id").asText();
    owner.call("PATCH", "/subscriptions/" + sid + "/status", Map.of("status", "Cancelled"));
    owner.call(
        "POST",
        "/goals",
        Map.of(
            "goalName",
            "New phone",
            "targetAmount",
            5000,
            "targetDate",
            java.time.LocalDate.now().plusMonths(4).toString()));
    String gid = owner.data(owner.call("GET", "/goals", null)).get(0).get("id").asText();
    var saving =
        Map.of(
            "subscriptionId",
            sid,
            "goalId",
            gid,
            "amount",
            1000,
            "savingsDate",
            java.time.LocalDate.now().toString(),
            "reason",
            "Renewal confirmed avoided");
    assertEquals(404, outsider.call("POST", "/savings", saving).statusCode());
    assertEquals(200, owner.call("POST", "/savings", saving).statusCode());
    assertEquals(409, owner.call("POST", "/savings", saving).statusCode());
    assertEquals(
        1000, owner.data(owner.call("GET", "/goals", null)).get(0).get("saved_amount").asInt());
    assertEquals(0, outsider.data(outsider.call("GET", "/savings", null)).size());
    assertTrue(owner.data(owner.call("GET", "/user/export", null)).has("savings"));
    assertEquals(503, owner.call("POST", "/auth/send-verification", Map.of()).statusCode());
    assertEquals(
        400,
        owner
            .call(
                "POST",
                "/auth/reset-password",
                Map.of("token", UUID.randomUUID(), "password", "another-long-password"))
            .statusCode());
    assertEquals(200, owner.call("DELETE", "/user/profile", null).statusCode());
    assertEquals(401, owner.call("GET", "/subscriptions", null).statusCode());
  }

  @Test
  void invalidReceiptDoesNotPersistData() throws Exception {
    var c = register();
    var client = c.http;
    String boundary = "subsave-test-boundary";
    String data =
        "--"
            + boundary
            + "\r\n"
            + "Content-Disposition: form-data; name=\"file\"; filename=\"receipt.pdf\"\r\n"
            + "Content-Type: application/pdf\r\n\r\n"
            + "not a PDF\r\n"
            + "--"
            + boundary
            + "--\r\n";
    var request =
        HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/api/receipts/extract"))
            .header("Origin", "http://localhost:5173")
            .header("X-Requested-With", "XMLHttpRequest")
            .header("Content-Type", "multipart/form-data; boundary=" + boundary)
            .POST(HttpRequest.BodyPublishers.ofString(data))
            .build();
    var response = client.send(request, HttpResponse.BodyHandlers.ofString());
    assertEquals(415, response.statusCode(), response.body());
    assertEquals(0, c.data(c.call("GET", "/payments", null)).size());
  }

  @Test
  void publicAuthWritesRequireTrustedOriginAndRequestMarker() throws Exception {
    var client = HttpClient.newHttpClient();
    var missingOrigin =
        HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/api/auth/login"))
            .header("Content-Type", "application/json")
            .POST(HttpRequest.BodyPublishers.ofString("{}"))
            .build();
    assertEquals(
        403, client.send(missingOrigin, HttpResponse.BodyHandlers.ofString()).statusCode());
    var foreignOrigin =
        HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/api/auth/login"))
            .header("Content-Type", "application/json")
            .header("Origin", "https://untrusted.example")
            .header("X-Requested-With", "XMLHttpRequest")
            .POST(HttpRequest.BodyPublishers.ofString("{}"))
            .build();
    assertEquals(
        403, client.send(foreignOrigin, HttpResponse.BodyHandlers.ofString()).statusCode());
  }

  @AfterAll
  static void stop() throws Exception {
    pg.close();
  }
}
