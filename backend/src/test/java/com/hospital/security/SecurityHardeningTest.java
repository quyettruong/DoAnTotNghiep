package com.hospital.security;

import jakarta.servlet.FilterChain;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.*;

class SecurityHardeningTest {

    @Test
    @DisplayName("1. RateLimitingFilter chan sau khi vuot nguong 30 request/phut cho /api/auth/login")
    void testRateLimitingFilter_BlocksExcessAuthRequests() throws Exception {
        RateLimitingFilter filter = new RateLimitingFilter();
        FilterChain chain = mock(FilterChain.class);

        for (int i = 0; i < 30; i++) {
            MockHttpServletRequest req = new MockHttpServletRequest("POST", "/api/auth/login");
            req.setRemoteAddr("192.168.10.50");
            MockHttpServletResponse res = new MockHttpServletResponse();
            filter.doFilter(req, res, chain);
            assertThat(res.getStatus()).isEqualTo(200);
        }

        MockHttpServletRequest blockedReq = new MockHttpServletRequest("POST", "/api/auth/login");
        blockedReq.setRemoteAddr("192.168.10.50");
        MockHttpServletResponse blockedRes = new MockHttpServletResponse();
        filter.doFilter(blockedReq, blockedRes, chain);

        assertThat(blockedRes.getStatus()).isEqualTo(429);
        assertThat(blockedRes.getHeader("Retry-After")).isEqualTo("60");
        assertThat(blockedRes.getContentAsString()).contains("success\":false");
        verify(chain, times(30)).doFilter(any(), any());
    }

    @Test
    @DisplayName("2. RateLimitingFilter tach biet gioi han theo IP qua X-Forwarded-For")
    void testRateLimitingFilter_SeparatesClientsByIp() throws Exception {
        RateLimitingFilter filter = new RateLimitingFilter();
        FilterChain chain = mock(FilterChain.class);

        for (int i = 0; i < 30; i++) {
            MockHttpServletRequest req = new MockHttpServletRequest("POST", "/api/auth/register");
            req.addHeader("X-Forwarded-For", "203.0.113.1, 10.0.0.1");
            MockHttpServletResponse res = new MockHttpServletResponse();
            filter.doFilter(req, res, chain);
            assertThat(res.getStatus()).isEqualTo(200);
        }

        // Different client IP must still pass cleanly
        MockHttpServletRequest otherIpReq = new MockHttpServletRequest("POST", "/api/auth/register");
        otherIpReq.addHeader("X-Forwarded-For", "203.0.113.99");
        MockHttpServletResponse otherIpRes = new MockHttpServletResponse();
        filter.doFilter(otherIpReq, otherIpRes, chain);
        assertThat(otherIpRes.getStatus()).isEqualTo(200);
    }

    @Test
    @DisplayName("3. LoginAttemptService khoa tam sau 5 lan dang nhap sai lien tiep")
    void testLoginAttemptService_BlocksAfterFiveFailures() {
        LoginAttemptService service = new LoginAttemptService();
        assertThat(service.isBlocked("patient1")).isFalse();

        for (int i = 0; i < 5; i++) {
            service.loginFailed("patient1");
        }
        assertThat(service.isBlocked("patient1")).isTrue();
        assertThat(service.isBlocked("patient2")).isFalse();

        service.loginSucceeded("patient2");
        assertThat(service.isBlocked("patient2")).isFalse();
    }
}
