package com.subsave.security;

import java.time.Instant;
import java.util.UUID;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.*;
import org.springframework.stereotype.Service;

@Service
public class TokenService {
  private final JwtEncoder encoder;
  private final JwtDecoder decoder;

  public TokenService(@Value("${JWT_SECRET}") String secret) {
    if (secret.toLowerCase(java.util.Locale.ROOT).contains("replace-with")
        || secret.toLowerCase(java.util.Locale.ROOT).contains("change-me"))
      throw new IllegalArgumentException(
          "Configure a real JWT_SECRET; example placeholders are not accepted");
    if (secret.getBytes(java.nio.charset.StandardCharsets.UTF_8).length < 32)
      throw new IllegalArgumentException("JWT_SECRET must contain at least 32 bytes");
    var key =
        new SecretKeySpec(secret.getBytes(java.nio.charset.StandardCharsets.UTF_8), "HmacSHA256");
    encoder = new NimbusJwtEncoder(new com.nimbusds.jose.jwk.source.ImmutableSecret<>(key));
    decoder = NimbusJwtDecoder.withSecretKey(key).macAlgorithm(MacAlgorithm.HS256).build();
  }

  public String issue(UUID user, String session) {
    var now = Instant.now();
    return encoder
        .encode(
            JwtEncoderParameters.from(
                JwsHeader.with(MacAlgorithm.HS256).build(),
                JwtClaimsSet.builder()
                    .issuer("subsave")
                    .subject(user.toString())
                    .issuedAt(now)
                    .expiresAt(now.plusSeconds(900))
                    .claim("session", session)
                    .build()))
        .getTokenValue();
  }

  public Jwt verify(String value) {
    var jwt = decoder.decode(value);
    if (!"subsave".equals(jwt.getClaimAsString("iss"))) throw new JwtException("Invalid issuer");
    return jwt;
  }

  public String refreshDigest(String token) {
    try {
      return java.util.Base64.getUrlEncoder()
          .withoutPadding()
          .encodeToString(
              java.security.MessageDigest.getInstance("SHA-256")
                  .digest(token.getBytes(java.nio.charset.StandardCharsets.UTF_8)));
    } catch (java.security.NoSuchAlgorithmException e) {
      throw new IllegalStateException(e);
    }
  }
}
