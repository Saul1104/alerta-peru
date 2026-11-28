package com.alertaperu.backend.security;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.time.Instant;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

@Component
@Order(Ordered.HIGHEST_PRECEDENCE)
public class RateLimitFilter extends OncePerRequestFilter {
  private record Window(long minute, int count) {}
  private final ConcurrentHashMap<String, Window> windows = new ConcurrentHashMap<>();

  @Override
  protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response,
      FilterChain chain) throws ServletException, IOException {
    String path = request.getRequestURI();
    boolean auth = path.startsWith("/api/auth/") && request.getMethod().equals("POST");
    boolean map = path.equals("/api/incidents") && request.getMethod().equals("GET");
    if (auth || map) {
      long minute = Instant.now().getEpochSecond() / 60;
      String key = request.getRemoteAddr() + (auth ? ":auth" : ":map");
      Window current = windows.compute(key, (ignored, old) ->
        old == null || old.minute() != minute ? new Window(minute, 1)
          : new Window(minute, old.count() + 1));
      if (current.count() > (auth ? 20 : 100)) {
        response.setStatus(429);
        response.setContentType("application/json");
        response.getWriter().write("{\"code\":\"RATE_LIMITED\",\"message\":\"Intenta luego\"}");
        return;
      }
    }
    chain.doFilter(request, response);
  }

  @Scheduled(fixedDelay = 300_000)
  public void cleanup() {
    long minute = Instant.now().getEpochSecond() / 60;
    windows.entrySet().removeIf(entry -> entry.getValue().minute() < minute - 2);
  }
}
