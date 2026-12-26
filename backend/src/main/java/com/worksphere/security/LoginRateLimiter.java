package com.worksphere.security;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.stereotype.Component;

@Component
public class LoginRateLimiter {

    public static final int MAX_ATTEMPTS = 5;
    public static final Duration WINDOW = Duration.ofMinutes(15);

    private final ConcurrentHashMap<String, Deque<Instant>> attempts = new ConcurrentHashMap<>();

    public boolean isBlocked(String email, String ip) {
        String key = buildKey(email, ip);
        Instant cutoff = Instant.now().minus(WINDOW);
        Deque<Instant> timestamps = attempts.get(key);
        if (timestamps == null) {
            return false;
        }
        synchronized (timestamps) {
            prune(timestamps, cutoff);
            if (timestamps.isEmpty()) {
                attempts.remove(key, timestamps);
                return false;
            }
            return timestamps.size() >= MAX_ATTEMPTS;
        }
    }

    public void recordFailure(String email, String ip) {
        String key = buildKey(email, ip);
        Instant now = Instant.now();
        Instant cutoff = now.minus(WINDOW);
        attempts.compute(key, (k, existing) -> {
            Deque<Instant> deque = existing != null ? existing : new ArrayDeque<>();
            synchronized (deque) {
                prune(deque, cutoff);
                deque.addLast(now);
            }
            return deque;
        });
    }

    public void reset(String email, String ip) {
        attempts.remove(buildKey(email, ip));
    }

    public void clearAll() {
        attempts.clear();
    }

    private String buildKey(String email, String ip) {
        String normalizedEmail = email == null ? "" : email.trim().toLowerCase();
        String normalizedIp = ip == null ? "" : ip.trim();
        return normalizedEmail + "|" + normalizedIp;
    }

    private void prune(Deque<Instant> timestamps, Instant cutoff) {
        while (!timestamps.isEmpty() && timestamps.peekFirst().isBefore(cutoff)) {
            timestamps.removeFirst();
        }
    }
}
