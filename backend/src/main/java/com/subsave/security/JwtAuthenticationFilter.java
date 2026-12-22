package com.subsave.security;

import jakarta.servlet.*;
import jakarta.servlet.http.*;
import java.io.IOException;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.filter.OncePerRequestFilter;

/** Validates signed access cookies and server-side session revocation before protected routes. */
public class JwtAuthenticationFilter extends OncePerRequestFilter {
  private final TokenService tokens;
  private final JdbcTemplate db;

  public JwtAuthenticationFilter(TokenService tokens, JdbcTemplate db) {
    this.tokens = tokens;
    this.db = db;
  }

  @Override
  protected void doFilterInternal(
      HttpServletRequest req, HttpServletResponse res, FilterChain chain)
      throws ServletException, IOException {
    String access =
        Arrays.stream(Optional.ofNullable(req.getCookies()).orElse(new Cookie[0]))
            .filter(c -> c.getName().equals("subsave_access"))
            .map(Cookie::getValue)
            .findFirst()
            .orElse("");
    if (!access.isBlank())
      try {
        var jwt = tokens.verify(access);
        var ids =
            db.queryForList(
                "select user_id from sessions where token=? and expires_at>now()",
                UUID.class,
                jwt.getClaimAsString("session"));
        if (!ids.isEmpty() && ids.getFirst().toString().equals(jwt.getSubject()))
          SecurityContextHolder.getContext()
              .setAuthentication(
                  new UsernamePasswordAuthenticationToken(ids.getFirst(), null, List.of()));
      } catch (org.springframework.security.oauth2.jwt.JwtException
          | IllegalArgumentException ignored) {
      }
    chain.doFilter(req, res);
  }
}
