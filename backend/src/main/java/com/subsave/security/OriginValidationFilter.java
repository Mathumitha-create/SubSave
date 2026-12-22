package com.subsave.security;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.Set;
import org.springframework.web.filter.OncePerRequestFilter;

/** Central CSRF defense for cookie-authenticated API writes, including public auth routes. */
public class OriginValidationFilter extends OncePerRequestFilter {
  private final String allowedOrigin;

  public OriginValidationFilter(String allowedOrigin) {
    this.allowedOrigin = allowedOrigin;
  }

  @Override
  protected void doFilterInternal(
      HttpServletRequest request, HttpServletResponse response, FilterChain chain)
      throws ServletException, IOException {
    if (request.getServletPath().startsWith("/api/")
        && !Set.of("GET", "HEAD", "OPTIONS").contains(request.getMethod())
        && (!allowedOrigin.equals(request.getHeader("Origin"))
            || !"XMLHttpRequest".equals(request.getHeader("X-Requested-With")))) {
      response.setStatus(HttpServletResponse.SC_FORBIDDEN);
      response.setContentType("application/json");
      response.getWriter().write("{\"message\":\"Origin validation failed\"}");
      return;
    }
    chain.doFilter(request, response);
  }
}
