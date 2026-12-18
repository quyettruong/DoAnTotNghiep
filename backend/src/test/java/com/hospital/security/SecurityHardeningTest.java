package com.hospital.security;

import com.hospital.controller.FileController;
import com.hospital.exception.BadRequestException;
import jakarta.servlet.FilterChain;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.mock.web.MockMultipartFile;

import java.nio.charset.StandardCharsets;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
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
    @DisplayName("2. RateLimitingFilter bo qua X-Forwarded-For gia mao mac dinh va chi tin khi bat trusted proxy")
    void testRateLimitingFilter_IgnoresSpoofedForwardedHeaderByDefault() throws Exception {
        RateLimitingFilter defaultFilter = new RateLimitingFilter();
        FilterChain chain = mock(FilterChain.class);

        for (int i = 0; i < 30; i++) {
            MockHttpServletRequest req = new MockHttpServletRequest("POST", "/api/auth/register");
            req.setRemoteAddr("198.51.100.7");
            req.addHeader("X-Forwarded-For", "203.0.113." + (i + 1));
            MockHttpServletResponse res = new MockHttpServletResponse();
            defaultFilter.doFilter(req, res, chain);
            assertThat(res.getStatus()).isEqualTo(200);
        }

        // Same remoteAddr with rotated spoofed X-Forwarded-For must still be blocked
        MockHttpServletRequest spoofedReq = new MockHttpServletRequest("POST", "/api/auth/register");
        spoofedReq.setRemoteAddr("198.51.100.7");
        spoofedReq.addHeader("X-Forwarded-For", "203.0.113.250");
        MockHttpServletResponse spoofedRes = new MockHttpServletResponse();
        defaultFilter.doFilter(spoofedReq, spoofedRes, chain);
        assertThat(spoofedRes.getStatus()).isEqualTo(429);

        // When behind trusted reverse proxy, distinct X-Forwarded-For clients are separated
        RateLimitingFilter proxyFilter = new RateLimitingFilter();
        proxyFilter.setTrustForwardedHeaders(true);
        for (int i = 0; i < 30; i++) {
            MockHttpServletRequest req = new MockHttpServletRequest("POST", "/api/auth/register");
            req.setRemoteAddr("10.0.0.1");
            req.addHeader("X-Forwarded-For", "203.0.113.1, 10.0.0.1");
            MockHttpServletResponse res = new MockHttpServletResponse();
            proxyFilter.doFilter(req, res, chain);
            assertThat(res.getStatus()).isEqualTo(200);
        }

        MockHttpServletRequest otherIpReq = new MockHttpServletRequest("POST", "/api/auth/register");
        otherIpReq.setRemoteAddr("10.0.0.1");
        otherIpReq.addHeader("X-Forwarded-For", "203.0.113.99");
        MockHttpServletResponse otherIpRes = new MockHttpServletResponse();
        proxyFilter.doFilter(otherIpReq, otherIpRes, chain);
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

    @Test
    @DisplayName("4. FileController chan tep gia mao duoi anh/PDF khong dung chu ky nhi phan magic bytes")
    void testFileController_RejectsSpoofedMagicBytes() {
        FileController controller = new FileController();

        MockMultipartFile fakePng = new MockMultipartFile(
                "file",
                "malicious.png",
                "image/png",
                "<script>alert(1)</script>".getBytes(StandardCharsets.UTF_8)
        );
        assertThatThrownBy(() -> controller.uploadFile(fakePng))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining("không khớp với định dạng");

        MockMultipartFile fakePdf = new MockMultipartFile(
                "file",
                "fake.pdf",
                "application/pdf",
                "NOT_A_REAL_PDF_FILE".getBytes(StandardCharsets.UTF_8)
        );
        assertThatThrownBy(() -> controller.uploadFile(fakePdf))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining("không khớp với định dạng");
    }
}
