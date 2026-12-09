import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import mongoose from "mongoose";
import request from "supertest";
import { app } from "./app.js";

const mongoUri = process.env.MONGODB_URI;
const integration = mongoUri ? describe : describe.skip;
const password = "BatteryTrace-Integration-Password-42!";

integration("BatteryTrace authenticated tenant and session boundaries", () => {
  beforeAll(async () => {
    await mongoose.connect(mongoUri!);
  });

  beforeEach(async () => {
    await mongoose.connection.dropDatabase();
    await Promise.all(mongoose.modelNames().map((name) => mongoose.model(name).createIndexes()));
  });

  afterAll(async () => {
    await mongoose.disconnect();
  });

  async function register(label: string) {
    const response = await request(app).post("/api/v1/auth/register").send({
      name: `Test ${label}`,
      email: `${label.toLowerCase()}-${Date.now()}-${Math.random().toString(16).slice(2)}@example.test`,
      password,
      organizationName: `Battery Workspace ${label}`,
    });
    expect(response.status).toBe(201);
    return response.body as {
      user: { id: string; email: string; organizationId: string };
      organization: { id: string };
      accessToken: string;
      refreshToken: string;
    };
  }

  async function createBattery(token: string, batteryId: string) {
    const response = await request(app)
      .post("/api/v1/batteries")
      .set("Authorization", `Bearer ${token}`)
      .send({
        batteryId,
        chemistry: "LFP",
        manufacturer: "Integration Fixture",
        model: "Test Pack",
        capacityKwh: 80,
        serialNumber: `serial-${batteryId}`,
        currentOwner: "Test Fleet",
      });
    expect(response.status).toBe(201);
    return response.body.battery as { _id: string; batteryId: string };
  }

  it("isolates batteries, lifecycle, observations, service records, end-of-life cases and audit events", async () => {
    const tenantA = await register("TenantA");
    const tenantB = await register("TenantB");
    const batteryA = await createBattery(tenantA.accessToken, "BT-SHARED-001");
    const batteryB = await createBattery(tenantB.accessToken, "BT-SHARED-001");

    const listB = await request(app)
      .get("/api/v1/batteries")
      .set("Authorization", `Bearer ${tenantB.accessToken}`);
    expect(listB.status).toBe(200);
    expect(listB.body.items.map((item: { _id: string }) => item._id)).toEqual([batteryB._id]);

    const foreignBattery = await request(app)
      .get(`/api/v1/batteries/${batteryA._id}`)
      .set("Authorization", `Bearer ${tenantB.accessToken}`);
    expect(foreignBattery.status).toBe(404);
    expect(foreignBattery.body.error.code).toBe("BATTERY_NOT_FOUND");

    const foreignEvent = await request(app)
      .post(`/api/v1/batteries/${batteryA._id}/events`)
      .set("Authorization", `Bearer ${tenantB.accessToken}`)
      .send({ type: "NOTE", note: "cross-tenant attempt" });
    expect(foreignEvent.status).toBe(404);

    const foreignObservation = await request(app)
      .post(`/api/v1/batteries/${batteryA._id}/observations`)
      .set("Authorization", `Bearer ${tenantB.accessToken}`)
      .send({
        observedAt: "2026-12-01T00:00:00.000Z",
        source: "integration fixture",
        metric: "STATE_OF_HEALTH_REPORTED",
        value: 95,
        unit: "%",
        provenance: "synthetic integration test data",
      });
    expect(foreignObservation.status).toBe(404);

    const foreignServiceRecord = await request(app)
      .post(`/api/v1/batteries/${batteryA._id}/service-records`)
      .set("Authorization", `Bearer ${tenantB.accessToken}`)
      .send({ kind: "INSPECTION", description: "Cross-tenant attempt" });
    expect(foreignServiceRecord.status).toBe(404);

    const serviceRecord = await request(app)
      .post(`/api/v1/batteries/${batteryA._id}/service-records`)
      .set("Authorization", `Bearer ${tenantA.accessToken}`)
      .send({
        kind: "MAINTENANCE",
        provider: "Fixture Service Co",
        description: "Scheduled maintenance record",
        performedAt: "2026-12-01T00:00:00.000Z",
      });
    expect(serviceRecord.status).toBe(201);

    const statusChange = await request(app)
      .post(`/api/v1/batteries/${batteryA._id}/events`)
      .set("Authorization", `Bearer ${tenantA.accessToken}`)
      .send({ type: "STATUS_CHANGE", status: "REUSE_ASSESSMENT" });
    expect(statusChange.status).toBe(201);

    const caseResponse = await request(app)
      .post(`/api/v1/batteries/${batteryA._id}/end-of-life-cases`)
      .set("Authorization", `Bearer ${tenantA.accessToken}`)
      .send({
        caseCode: "BT-CASE-001",
        pathway: "SECOND_LIFE",
        assessmentSummary: "Human review initiated for a potential second-life pathway.",
        assessmentEvidence: [],
      });
    expect(caseResponse.status).toBe(201);
    const caseId = caseResponse.body.item._id;

    const casesForB = await request(app)
      .get("/api/v1/end-of-life-cases")
      .set("Authorization", `Bearer ${tenantB.accessToken}`);
    expect(casesForB.status).toBe(200);
    expect(casesForB.body.items).toHaveLength(0);

    const foreignCase = await request(app)
      .get(`/api/v1/end-of-life-cases/${caseId}`)
      .set("Authorization", `Bearer ${tenantB.accessToken}`);
    expect(foreignCase.status).toBe(404);
    expect(foreignCase.body.error.code).toBe("END_OF_LIFE_CASE_NOT_FOUND");

    const foreignDecision = await request(app)
      .patch(`/api/v1/end-of-life-cases/${caseId}/decision`)
      .set("Authorization", `Bearer ${tenantB.accessToken}`)
      .send({
        decision: "SECOND_LIFE",
        decisionRationale: "Unauthorized cross-tenant decision attempt.",
      });
    expect(foreignDecision.status).toBe(404);

    const auditForB = await request(app)
      .get("/api/v1/audit-events")
      .set("Authorization", `Bearer ${tenantB.accessToken}`);
    expect(auditForB.status).toBe(200);
    expect(auditForB.body.items.length).toBeGreaterThan(0);
    expect(auditForB.body.items.every((item: { organization: string }) =>
      item.organization === tenantB.user.organizationId,
    )).toBe(true);

    const auditForA = await request(app)
      .get("/api/v1/audit-events")
      .set("Authorization", `Bearer ${tenantA.accessToken}`);
    expect(auditForA.status).toBe(200);
    expect(auditForA.body.items.every((item: { organization: string }) =>
      item.organization === tenantA.user.organizationId,
    )).toBe(true);
  });

  it("enforces the current database role and invalidates access after membership removal", async () => {
    const tenant = await register("RoleChange");
    const users = mongoose.connection.collection("users");
    const userId = new mongoose.Types.ObjectId(tenant.user.id);
    await users.updateOne(
      { _id: userId },
      { $set: { "memberships.0.role": "viewer" } },
    );

    const read = await request(app)
      .get("/api/v1/batteries")
      .set("Authorization", `Bearer ${tenant.accessToken}`);
    expect(read.status).toBe(200);

    const write = await request(app)
      .post("/api/v1/batteries")
      .set("Authorization", `Bearer ${tenant.accessToken}`)
      .send({
        batteryId: "BT-VIEWER-001",
        chemistry: "LFP",
        manufacturer: "Integration Fixture",
        capacityKwh: 20,
      });
    expect(write.status).toBe(403);
    expect(write.body.error.code).toBe("FORBIDDEN");

    await users.updateOne({ _id: userId }, { $set: { memberships: [] } });
    const revoked = await request(app)
      .get("/api/v1/batteries")
      .set("Authorization", `Bearer ${tenant.accessToken}`);
    expect(revoked.status).toBe(403);
    expect(revoked.body.error.code).toBe("MEMBERSHIP_REVOKED");
  });

  it("allows only one concurrent refresh rotation and rejects replay and logout-revoked tokens", async () => {
    const tenant = await register("RefreshRace");
    const attempts = await Promise.all([
      request(app).post("/api/v1/auth/refresh").send({ refreshToken: tenant.refreshToken }),
      request(app).post("/api/v1/auth/refresh").send({ refreshToken: tenant.refreshToken }),
    ]);
    expect(attempts.map((response) => response.status).sort()).toEqual([200, 401]);
    const rotated = attempts.find((response) => response.status === 200)!;

    const replay = await request(app)
      .post("/api/v1/auth/refresh")
      .send({ refreshToken: tenant.refreshToken });
    expect(replay.status).toBe(401);
    expect(replay.body.error.code).toBe("INVALID_REFRESH_TOKEN");

    const logout = await request(app)
      .post("/api/v1/auth/logout")
      .send({ refreshToken: rotated.body.refreshToken });
    expect(logout.status).toBe(204);

    const revoked = await request(app)
      .post("/api/v1/auth/refresh")
      .send({ refreshToken: rotated.body.refreshToken });
    expect(revoked.status).toBe(401);
    expect(revoked.body.error.code).toBe("INVALID_REFRESH_TOKEN");
  });

  it("enforces tenant-scoped battery identifiers while returning a stable duplicate conflict", async () => {
    const tenantA = await register("DuplicateA");
    const tenantB = await register("DuplicateB");
    await createBattery(tenantA.accessToken, "BT-UNIQUE-001");
    await createBattery(tenantB.accessToken, "BT-UNIQUE-001");

    const duplicate = await request(app)
      .post("/api/v1/batteries")
      .set("Authorization", `Bearer ${tenantA.accessToken}`)
      .send({
        batteryId: "BT-UNIQUE-001",
        chemistry: "LFP",
        manufacturer: "Integration Fixture",
        capacityKwh: 50,
      });
    expect(duplicate.status).toBe(409);
    expect(duplicate.body.error.code).toBe("DUPLICATE_RESOURCE");
  });
});
