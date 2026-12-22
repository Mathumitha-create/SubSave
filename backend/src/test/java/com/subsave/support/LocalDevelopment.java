package com.subsave.support;

import com.subsave.SubSaveApplication;
import io.zonky.test.db.postgres.embedded.EmbeddedPostgres;
import java.nio.file.*;
import java.util.UUID;

/** Optional local launcher: real PostgreSQL, no Docker or system database installation. */
public class LocalDevelopment {
  public static void main(String[] args) throws Exception {
    var dir = Path.of(".local");
    Files.createDirectories(dir);
    restrict(dir, "rwx------");
    String signingKey = privateSecret(dir.resolve("jwt-secret"));
    String databasePassword = privateSecret(dir.resolve("database-password"));
    System.setProperty("JWT_SECRET", signingKey);
    var pg =
        EmbeddedPostgres.builder()
            .setPort(55432)
            .setDataDirectory(dir.resolve("postgres").toFile())
            .setConnectConfig("password", databasePassword)
            .setCleanDataDirectory(false)
            .start();
    try {
      LocalPostgresSecurity.configure(pg, dir.resolve("postgres"), databasePassword);
    } catch (Exception e) {
      pg.close();
      throw e;
    }
    // Keep credentials out of URLs, which database libraries may log.
    System.setProperty("spring.datasource.url", "jdbc:postgresql://127.0.0.1:55432/postgres");
    System.setProperty("spring.datasource.username", "postgres");
    System.setProperty("spring.datasource.password", databasePassword);
    System.setProperty("DEMO_ENABLED", "true");
    System.setProperty("server.port", "18080");
    System.setProperty("server.address", "127.0.0.1");
    Runtime.getRuntime()
        .addShutdownHook(
            new Thread(
                () -> {
                  try {
                    pg.close();
                  } catch (Exception ignored) {
                  }
                }));
    SubSaveApplication.main(args);
  }

  private static String privateSecret(Path path) throws Exception {
    if (!Files.exists(path)) {
      if (Files.getFileStore(path.getParent()).supportsFileAttributeView("posix"))
        Files.createFile(
            path,
            java.nio.file.attribute.PosixFilePermissions.asFileAttribute(
                java.nio.file.attribute.PosixFilePermissions.fromString("rw-------")));
      else Files.createFile(path);
      Files.writeString(path, UUID.randomUUID().toString() + UUID.randomUUID());
    }
    restrict(path, "rw-------");
    return Files.readString(path);
  }

  private static void restrict(Path path, String permissions) throws Exception {
    if (Files.getFileStore(path).supportsFileAttributeView("posix"))
      Files.setPosixFilePermissions(
          path, java.nio.file.attribute.PosixFilePermissions.fromString(permissions));
  }
}
