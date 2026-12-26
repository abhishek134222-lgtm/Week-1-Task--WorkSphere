package com.worksphere.security;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import org.junit.jupiter.api.Test;
import com.worksphere.model.Role;
import com.worksphere.model.RoleName;
import com.worksphere.model.User;

class JwtServiceTest {

    @Test
    void rejectsNullBlankAndShortSecrets() {
        assertThrows(IllegalStateException.class, () -> new JwtService(null, 60_000));
        assertThrows(IllegalStateException.class, () -> new JwtService("", 60_000));
        assertThrows(IllegalStateException.class, () -> new JwtService("   ", 60_000));
        assertThrows(IllegalStateException.class, () -> new JwtService("too-short-secret", 60_000));
    }

    @Test
    void acceptsValidSecretAndRoundTripsToken() {
        JwtService service = new JwtService("0123456789abcdef0123456789abcdef", 60_000);
        User user = new User();
        user.setName("Test User");
        user.setEmail("test@example.com");
        user.setPasswordHash("bcrypt-hash-1");
        user.setRole(new Role(RoleName.EMPLOYEE));

        String token = service.generateToken(user);
        assertEquals("test@example.com", service.extractEmail(token));
        assertTrue(service.isTokenValid(token, "test@example.com"));
        assertTrue(service.isTokenValid(token, "test@example.com", "bcrypt-hash-1"));
        assertFalse(service.isTokenValid(token, "test@example.com", "bcrypt-hash-2"));
    }
}
