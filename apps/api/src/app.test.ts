import { afterEach,describe,expect,it } from "vitest";
import request from "supertest";
import { app } from "./app.js";
afterEach(()=>{});
describe("HTTP foundation",()=>{it("requires authentication for health and warranty analytics",async()=>{const portfolio=await request(app).get("/api/v1/analytics/portfolio");expect(portfolio.status).toBe(401);const trend=await request(app).get("/api/v1/analytics/batteries/000000000000000000000001/health-trend");expect(trend.status).toBe(401);});it("serves liveness without database access",async()=>{const response=await request(app).get("/health/live");expect(response.status).toBe(200);expect(response.body.status).toBe("ok");});it("returns a consistent 404 envelope",async()=>{const response=await request(app).get("/missing");expect(response.status).toBe(404);expect(response.body.error.code).toBe("NOT_FOUND");});});
