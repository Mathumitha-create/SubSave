package com.subsave.support;

import io.zonky.test.db.postgres.embedded.EmbeddedPostgres;
import java.nio.file.Files;
import java.nio.file.Path;

/** Configure the persistent development database to require its private local password. */
final class LocalPostgresSecurity {
  private LocalPostgresSecurity() {}

  static void configure(EmbeddedPostgres pg, Path data, String password) throws Exception {
    try (var connection = pg.getPostgresDatabase().getConnection()) {
      connection.createStatement().execute("SET password_encryption='scram-sha-256'");
      String command;
      try (var statement =
          connection.prepareStatement(
              "SELECT format('ALTER ROLE postgres WITH PASSWORD %L', ?::text)")) {
        statement.setString(1, password);
        try (var rows = statement.executeQuery()) {
          rows.next();
          command = rows.getString(1);
        }
      }
      connection.createStatement().execute(command);
      Files.writeString(
          data.resolve("pg_hba.conf"),
          "local all all scram-sha-256\n"
              + "host all all 127.0.0.1/32 scram-sha-256\n"
              + "host all all ::1/128 scram-sha-256\n");
      try (var rows = connection.createStatement().executeQuery("SELECT pg_reload_conf()")) {
        rows.next();
        if (!rows.getBoolean(1)) throw new IllegalStateException("Database auth reload failed");
      }
    }
  }
}
