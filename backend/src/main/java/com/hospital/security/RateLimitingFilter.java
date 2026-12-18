package com.hospital.security;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;

/**
 * Sliding fixed-window IP rate limiter protecting auth, AI, and general API endpoints
 * from brute-force, credential stuffing, registration spam, and application-layer floods.
 */
@Component
public class RateLimitingFilter extends OncePerRequestFilter {

    private static final long WINDOW_MS = 60_000L;
    private static final int AUTH_LIMIT_PER_MIN = 30;
    private static final int AI_PUBLIC_LIMIT_PER_MIN = 60;
    private static final int GENERAL_API_LIMIT_PER_MIN = 300;
    private static final int MAX_TRACKED_KEYS = 5_000;

    private record WindowCounter(long windowStartMs, AtomicInteger count) {}

    private final Map<String, WindowCounter> counters = new ConcurrentHashMap<>();

    @Value("${app.security.trust-forwarded-headers:false}")
    private boolean trustForwardedHeaders = false;

    public void setTrustForwardedHeaders(boolean trustForwardedHeaders) {
        this.trustForwardedHeaders = trustForwardedHeaders;
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain
    ) throws ServletException, IOException {
        String uri = request.getRequestURI();
        if (uri == null || !uri.startsWith("/api/")) {
            filterChain.doFilter(request, response);
            return;
        }

        String tier;
        int limit;
        if (uri.startsWith("/api/auth/login") || uri.startsWith("/api/auth/register")) {
            tier = "AUTH";
            limit = AUTH_LIMIT_PER_MIN;
        } else if (uri.startsWith("/api/ai/predict")) {
            tier = "AI";
            limit = AI_PUBLIC_LIMIT_PER_MIN;
        } else {
            tier = "API";
            limit = GENERAL_API_LIMIT_PER_MIN;
        }

        String clientIp = extractClientIp(request);
        String key = tier + ":" + clientIp;
        long nowMs = Instant.now().toEpochMilli();

        if (counters.size() > MAX_TRACKED_KEYS) {
            counters.entrySet().removeIf(e -> nowMs - e.getValue().windowStartMs() >= WINDOW_MS);
        }

        WindowCounter counter = counters.compute(key, (k, existing) -> {
            if (existing == null || nowMs - existing.windowStartMs() >= WINDOW_MS) {
                return new WindowCounter(nowMs, new AtomicInteger(1));
            }
            existing.count().incrementAndGet();
            return existing;
        });

        int currentCount = counter.count().get();
        if (currentCount > limit) {
            response.setStatus(429);
            response.setCharacterEncoding(StandardCharsets.UTF_8.name());
            response.setContentType(MediaType.APPLICATION_JSON_VALUE);
            response.setHeader("Retry-After", "60");
            response.getWriter().write(
                    "{\"success\":false,\"message\":\"Quá nhiều yêu cầu từ địa chỉ của bạn. Vui lòng thử lại sau ít phút.\"}"
            );
            return;
        }

        filterChain.doFilter(request, response);
    }

    private String extractClientIp(HttpServletRequest request) {
        if (trustForwardedHeaders) {
            String forwarded = request.getHeader("X-Forwarded-For");
            if (forwarded != null && !forwarded.isBlank()) {
                int commaIdx = forwarded.indexOf(',');
                String firstIp = (commaIdx > 0 ? forwarded.substring(0, commaIdx) : forwarded).trim();
                if (!firstIp.isEmpty()) {
                    return firstIp;
                }
            }
        }
        String remoteAddr = request.getRemoteAddr();
        return remoteAddr != null ? remoteAddr : "unknown";
    }
}
