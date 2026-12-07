# BatteryTrace API reference

This reference documents the currently implemented Express API. Domain routes are mounted under \`/api/v1\`; health endpoints are mounted at the root. JSON request bodies are limited to 256 KB.

## Health and authentication

| Method | Path | Access | Behavior |
|---|---|---|---|
| GET | /health/live | Public | Process liveness; does not require MongoDB |
| GET | /health/ready | Public | MongoDB readiness; returns 503 while disconnected |
| POST | /api/v1/auth/register | Public | Creates a user, organization, owner membership and session |
| POST | /api/v1/auth/login | Public | Authenticates email/password and selects an organization membership |
| POST | /api/v1/auth/refresh | Public | Rotates a valid refresh token |
| POST | /api/v1/auth/logout | Public | Revokes the supplied refresh token |
| GET | /api/v1/auth/me | Authenticated | Returns current user, organization and role |

Password hashes use salted scrypt. Access tokens are signed and short-lived (15 minutes). Refresh tokens are opaque, stored as SHA-256 digests, expire after 30 days and are revoked/replaced on rotation. Authentication middleware resolves the principal before any protected route. Organization context is taken from the verified token, not a client-supplied tenant identifier.

## Battery registry and lifecycle

All listed routes require authentication. Writes are restricted to owner, admin or operator roles.

| Method | Path | Behavior |
|---|---|---|
| POST | /api/v1/batteries | Register a battery with unique tenant-scoped identity, chemistry, manufacturer, capacity and optional manufacture/serial/owner metadata |
| GET | /api/v1/batteries | Paginated tenant-scoped registry; supports status and text search filters |
| GET | /api/v1/batteries/:id | Read a battery within the active organization |
| PATCH | /api/v1/batteries/:id | Update permitted battery metadata; battery ID is immutable |
| POST | /api/v1/batteries/:id/events | Record custody transfer, lifecycle status change or note |
| GET | /api/v1/batteries/:id/events | Read battery lifecycle history |
| POST | /api/v1/batteries/:id/observations | Record a sourced, timestamped health/measurement observation |
| GET | /api/v1/batteries/:id/observations | Read observations for a tenant-owned battery |
| POST | /api/v1/batteries/:id/service-records | Record warranty claim, inspection, repair or maintenance activity |
| GET | /api/v1/batteries/:id/service-records | Read battery service history |

Observation metrics include voltage, temperature, capacity, resistance, cycle count and source-reported state of health. Each observation stores source and provenance; the API explicitly does not calculate or certify battery state of health.

## End-of-life and circularity cases

These routes are tenant-scoped. Case creation and state-changing operations require owner, admin or operator roles.

| Method | Path | Behavior |
|---|---|---|
| GET | /api/v1/end-of-life-cases | Paginated case list; optional lifecycle status filter |
| POST | /api/v1/batteries/:id/end-of-life-cases | Create a case for a battery in reuse-assessment or recycling lifecycle state |
| GET | /api/v1/end-of-life-cases/:id | Read a case and its battery summary |
| PATCH | /api/v1/end-of-life-cases/:id/decision | Record a human decision and rationale during assessment |
| PATCH | /api/v1/end-of-life-cases/:id/handoff | Record partner handoff details and evidence references |
| PATCH | /api/v1/end-of-life-cases/:id/close | Record closeout notes, recovered weight and optional certificate reference |

The enforced forward case lifecycle is \`ASSESSMENT → DECISION_RECORDED → HANDED_OFF → CLOSED\`. Decision, handoff and closeout payloads are schema-validated. Evidence is stored as HTTPS references and descriptions only; the API does not implement file upload or scan evidence content. Duplicate open cases for the same battery are rejected. Recycling/recovery closeout can retire the battery and records lifecycle/audit events.

## Analytics and audit

| Method | Path | Access / behavior |
|---|---|---|
| GET | /api/v1/analytics/portfolio | Authenticated tenant-scoped battery portfolio, lifecycle breakdown, reported SOH and warranty/service summaries; page size capped at 100 |
| GET | /api/v1/analytics/batteries/:id/health-trend | Authenticated battery-specific measurement history; supported metrics, maximum 730-day range and 2,000 result cap |
| GET | /api/v1/audit-events | Authenticated tenant-scoped paginated audit history; page size capped at 100 |

Analytics labels reported SOH as source-reported and does not present it as a certified diagnostic. Health-trend measurements preserve source/provenance context and are not normalized into diagnostic conclusions.

## Authorization and tenancy boundaries

- The authenticated access token supplies user ID, organization ID and role.
- Every battery, observation, service record, lifecycle event, end-of-life case and audit query is scoped to the authenticated organization.
- Nested resource operations first resolve the battery/case within that organization; a foreign-tenant resource is treated as not found.
- Owner, admin and operator roles can perform battery registry, lifecycle, observation, service and end-of-life mutations. Other authenticated roles are read-only for these route guards.
- Registration creates the initial organization owner membership; login selects one of the user's memberships.
- Client-supplied organization IDs are not accepted as authority for protected operations.

## Validation and error conventions

- 401: missing/invalid access token or invalid refresh token.
- 403: membership or role authorization failure.
- 404: unknown route or resource not found within the active tenant.
- 409: duplicate resource or invalid/conflicting workflow state.
- 422: Zod request validation failure.
- 500: unexpected server error; internal details are not returned.
- Readiness returns 503 when MongoDB is disconnected.

## Integration and assurance limitations

No OEM/BMS telemetry connector, vehicle telematics, certified battery diagnostic algorithm, carbon accounting, digital product passport exchange, blockchain anchoring, recycler marketplace, payment, automated regulatory filing or remote battery control is implemented by these routes. Partner handoff and evidence are manually recorded references. The API documentation is a contract map of current code, not a certification, compliance attestation or claim of production readiness.
