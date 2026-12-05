# BatteryTrace — Milestone 2: Battery lifecycle operations

## Delivered capabilities
- Organization registration, email/password login, membership-aware organization selection, short-lived HMAC-SHA256 access tokens, opaque refresh-token rotation/revocation and logout.
- Passwords use salted scrypt hashes. Access tokens expire after 15 minutes; refresh tokens are stored only as SHA-256 digests with a 30-day expiry.
- Tenant-scoped battery registry with organization-scoped unique IDs, chemistry, manufacturer/model, capacity, manufacture date, serial number, owner and lifecycle state.
- Append-only custody/status/note events; health observations preserve source, observation time, metric, value, unit and provenance.
- Warranty claim, inspection, repair and maintenance records; append-only audit event records.
- Owner/admin/operator mutation gates; authenticated viewers can read. Organization scope is derived from the signed access token, never client-provided organization fields.
- Pagination and search/filtering on registry and audit feed. Battery subresource queries are scoped to the authenticated organization.

## API
- POST /api/v1/auth/register, /auth/login, /auth/refresh, /auth/logout; GET /auth/me
- GET/POST /api/v1/batteries; GET/PATCH /api/v1/batteries/:id
- GET/POST /api/v1/batteries/:id/events
- GET/POST /api/v1/batteries/:id/observations
- GET/POST /api/v1/batteries/:id/service-records
- GET /api/v1/audit-events

## Boundaries and production follow-ups
No certified state-of-health calculation is performed; reported values and raw measurements remain provenance-bearing observations. No BMS/OCPP/vehicle telemetry, external identity provider, object storage, recycler network, regulatory certification or verified compliance passport integration is included. Evidence files are not uploaded; service records store metadata only.

Set a high-entropy AUTH_TOKEN_SECRET in the deployment environment; the development fallback is not suitable for production. Before production, add HTTPS, rate limiting, email verification, password reset, refresh-token reuse-family detection, membership administration, stronger audit immutability controls and private object storage.
