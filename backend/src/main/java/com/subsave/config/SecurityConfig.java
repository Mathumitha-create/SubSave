package com.subsave.config;

import com.subsave.security.JwtAuthenticationFilter;
import com.subsave.security.OriginValidationFilter;
import com.subsave.security.TokenService;
import java.util.List;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.*;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.web.cors.*;

@Configuration
public class SecurityConfig {
  @Bean
  BCryptPasswordEncoder encoder() {
    return new BCryptPasswordEncoder(12);
  }

  @Bean
  SecurityFilterChain security(
      HttpSecurity h,
      TokenService tokens,
      org.springframework.jdbc.core.JdbcTemplate db,
      @Value("${app.origin}") String origin)
      throws Exception {
    h.csrf(c -> c.disable())
        .cors(
            c ->
                c.configurationSource(
                    req -> {
                      var x = new CorsConfiguration();
                      x.setAllowedOrigins(List.of(origin));
                      x.setAllowedMethods(
                          List.of("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"));
                      x.setAllowedHeaders(List.of("Content-Type", "X-Requested-With"));
                      x.setAllowCredentials(true);
                      return x;
                    }))
        .addFilterBefore(
            new OriginValidationFilter(origin),
            org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter
                .class)
        .addFilterBefore(
            new JwtAuthenticationFilter(tokens, db),
            org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter
                .class)
        .exceptionHandling(
            e ->
                e.authenticationEntryPoint(
                    (req, res, ex) -> {
                      res.setStatus(401);
                      res.setContentType("application/json");
                      res.getWriter().write("{\"message\":\"Please sign in again\"}");
                    }))
        .authorizeHttpRequests(
            a ->
                a.requestMatchers(
                        "/api/auth/register",
                        "/api/auth/login",
                        "/api/auth/refresh",
                        "/api/auth/forgot-password",
                        "/api/auth/reset-password",
                        "/api/auth/verify-email",
                        "/api/auth/demo")
                    .permitAll()
                    .requestMatchers("/api/**")
                    .authenticated()
                    .anyRequest()
                    .permitAll())
        .sessionManagement(
            s ->
                s.sessionCreationPolicy(
                    org.springframework.security.config.http.SessionCreationPolicy.STATELESS));
    return h.build();
  }
}
