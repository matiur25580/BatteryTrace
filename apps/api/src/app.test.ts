import { canTransitionEndOfLifeCase } from "./routes.js";
import { describe, expect, it } from "vitest";
import request from "supertest";
import { app } from "./app.js";

const protectedRoutes: Array<["GET" | "POST" | "PATCH", string]> = [
  ["GET", "/api/v1/auth/me"],
  ["POST", "/api/v1/batteries"],
  ["GET", "/api/v1/batteries"],
  ["GET", "/api/v1/batteries/000000000000000000000001"],
  ["PATCH", "/api/v1/batteries/000000000000000000000001"],
  ["POST", "/api/v1/batteries/000000000000000000000001/events"],
  ["GET", "/api/v1/batteries/000000000000000000000001/events"],
  ["POST", "/api/v1/batteries/000000000000000000000001/observations"],
  ["GET", "/api/v1/batteries/000000000000000000000001/observations"],
  ["POST", "/api/v1/batteries/000000000000000000000001/service-records"],
  ["GET", "/api/v1/batteries/000000000000000000000001/service-records"],
  ["GET", "/api/v1/end-of-life-cases"],
  ["POST", "/api/v1/batteries/000000000000000000000001/end-of-life-cases"],
  ["GET", "/api/v1/end-of-life-cases/000000000000000000000001"],
  ["PATCH", "/api/v1/end-of-life-cases/000000000000000000000001/decision"],
  ["PATCH", "/api/v1/end-of-life-cases/000000000000000000000001/handoff"],
  ["PATCH", "/api/v1/end-of-life-cases/000000000000000000000001/close"],
  ["GET", "/api/v1/analytics/portfolio"],
  ["GET", "/api/v1/analytics/batteries/000000000000000000000001/health-trend"],
  ["GET", "/api/v1/audit-events"],
];

describe("End-of-life case lifecycle", () => {
  it("permits only forward case transitions", () => {
    expect(canTransitionEndOfLifeCase("ASSESSMENT", "DECISION_RECORDED")).toBe(true);
    expect(canTransitionEndOfLifeCase("DECISION_RECORDED", "HANDED_OFF")).toBe(true);
    expect(canTransitionEndOfLifeCase("HANDED_OFF", "CLOSED")).toBe(true);
    expect(canTransitionEndOfLifeCase("ASSESSMENT", "HANDED_OFF")).toBe(false);
    expect(canTransitionEndOfLifeCase("CLOSED", "ASSESSMENT")).toBe(false);
    expect(canTransitionEndOfLifeCase("HANDED_OFF", "DECISION_RECORDED")).toBe(false);
  });
});

describe("HTTP authentication boundary", () => {
  it.each(protectedRoutes)("rejects unauthenticated %s %s", async (method, path) => {
    const agent = request(app);
    const response = method === "GET" ? await agent.get(path)
      : method === "POST" ? await agent.post(path).send({})
      : await agent.patch(path).send({});
    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe("UNAUTHENTICATED");
  });

  it("rejects malformed bearer tokens before protected handlers", async () => {
    const response = await request(app).get("/api/v1/batteries")
      .set("Authorization", "Bearer malformed-token");
    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe("UNAUTHENTICATED");
  });

  it("serves liveness without database access", async () => {
    const response = await request(app).get("/health/live");
    expect(response.status).toBe(200);
    expect(response.body.status).toBe("ok");
  });

  it("reports readiness with an explicit database state", async () => {
    const response = await request(app).get("/health/ready");
    expect([200, 503]).toContain(response.status);
    expect(["ready", "not_ready"]).toContain(response.body.status);
    expect(["connected", "disconnected"]).toContain(response.body.database);
  });

  it("returns a consistent 404 envelope", async () => {
    const response = await request(app).get("/missing");
    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe("NOT_FOUND");
  });
});
