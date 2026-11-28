package com.alertaperu.backend.security;

import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Date;
import java.util.UUID;
import javax.crypto.SecretKey;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

@Service
public class JwtService {
  private final SecretKey key;

  public JwtService(@Value("${app.jwt-secret}") String secret) {
    if (secret.getBytes(StandardCharsets.UTF_8).length < 32) {
      throw new IllegalStateException("JWT_SECRET debe tener al menos 32 bytes");
    }
    key = Keys.hmacShaKeyFor(secret.getBytes(StandardCharsets.UTF_8));
  }

  public String issue(UUID userId) {
    var now = Instant.now();
    return Jwts.builder().subject(userId.toString()).issuedAt(Date.from(now))
      .expiration(Date.from(now.plusSeconds(900))).signWith(key).compact();
  }

  public UUID parse(String token) {
    return UUID.fromString(Jwts.parser().verifyWith(key).build()
      .parseSignedClaims(token).getPayload().getSubject());
  }
}
