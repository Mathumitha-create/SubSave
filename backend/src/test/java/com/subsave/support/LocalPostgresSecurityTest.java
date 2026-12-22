package com.subsave.support;

import static org.junit.jupiter.api.Assertions.*;

import io.zonky.test.db.postgres.embedded.EmbeddedPostgres;
import java.nio.file.Path;
import java.sql.DriverManager;
import java.sql.SQLException;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

class LocalPostgresSecurityTest {
  @TempDir Path temp;

  @Test
  void passwordIsRequiredAndDataSurvivesRestart() throws Exception {
    String password = UUID.randomUUID().toString();
    Path data = temp.resolve("database");
    var pg =
        EmbeddedPostgres.builder()
            .setPort(0)
            .setDataDirectory(data.toFile())
            .setCleanDataDirectory(false)
            .setConnectConfig("password", password)
            .start();
    try {
      LocalPostgresSecurity.configure(pg, data, password);
      try (var connection = pg.getPostgresDatabase().getConnection()) {
        connection.createStatement().execute("CREATE TABLE security_probe(value INTEGER)");
        connection.createStatement().execute("INSERT INTO security_probe VALUES(42)");
      }
      String url = "jdbc:postgresql://127.0.0.1:" + pg.getPort() + "/postgres";
      assertThrows(SQLException.class, () -> DriverManager.getConnection(url, "postgres", ""));
    } finally {
      pg.close();
    }
    try (var restarted =
            EmbeddedPostgres.builder()
                .setPort(0)
                .setDataDirectory(data.toFile())
                .setCleanDataDirectory(false)
                .setConnectConfig("password", password)
                .start();
        var connection = restarted.getPostgresDatabase().getConnection();
        var rows = connection.createStatement().executeQuery("SELECT value FROM security_probe")) {
      assertTrue(rows.next());
      assertEquals(42, rows.getInt(1));
    }
  }
}
