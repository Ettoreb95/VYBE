/**
 * @jest-environment node
 */
import request from "supertest";
import { app } from '../socket.js';

describe("Rate Limiting", () => {
    
    it("should block requests to /api/v1/auth/signin after 20 attempts", async () => {
        // Send 20 requests
        // We use a dummy body; validation might fail (400) or DB error (500), 
        // but rate limiter counts requests based on IP regardless of outcome.
        const payload = { email: "rate-limit-test@example.com", password: "Password1!" };
        
        for (let i = 0; i < 20; i++) {
            const res = await request(app)
                .post("/api/v1/auth/signin")
                .send(payload);
            
            // Should not be 429
            expect(res.status).not.toBe(429);
        }

        // 21st request should be blocked
        const res = await request(app)
            .post("/api/v1/auth/signin")
            .send(payload);
        
        expect(res.status).toBe(429);
        expect(res.body.success).toBe(false);
        expect(res.body.code).toBe("RATE_LIMIT_EXCEEDED");
    }, 30000); 
});
