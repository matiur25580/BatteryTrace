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


# Milestone 3 — Health & warranty intelligence

## Delivered capabilities
- Tenant-scoped portfolio analytics combining battery registry, provenance-bearing health observations and service records.
- Per-battery latest reported state-of-health observation, difference between the two latest reported observations, latest recorded cycle count and observation recency.
- Warranty expiry status derived from recorded service-record expiry dates: active, expiring within 30 days, expired or unknown.
- Open service-case counts and battery lifecycle-state breakdown.
- Filterable, paginated portfolio endpoint and per-battery time-series endpoint for source-reported SOH, cycle count, temperature, voltage, capacity and resistance.

## API
- `GET /api/v1/analytics/portfolio?page=&limit=&status=` — tenant-scoped summary and battery intelligence rows.
- `GET /api/v1/analytics/batteries/:id/health-trend?metric=&from=&to=` — provenance-preserving observation series, up to 730 days.

## Interpretation and boundaries
SOH values and changes are source-reported only. The displayed change is a difference between the two latest reported values; it is not a modelled degradation estimate, certified battery-health calculation or safety decision. Temperature, voltage, capacity and resistance are returned as recorded without manufacturer-specific thresholds or diagnosis. Warranty status is derived from dates present in service records and is not a legal warranty determination. No external BMS or telemetry integration is introduced.


# Milestone 4 — End-of-life & circularity management

## Delivered capabilities
- Organization-scoped end-of-life cases linked to an existing battery asset, with unique case codes, selected pathway, assessment summary and HTTPS evidence references.
- Human-entered disposition decisions: second-life, recycling, material recovery, hold or not suitable, with mandatory rationale and optional estimated remaining capacity.
- Explicit lifecycle: assessment → decision recorded → handoff recorded → closed. Compare-and-set status updates reject stale or invalid transitions.
- Handoff partner, reference, timestamp and HTTPS evidence references; closeout notes, recovered material weight and optional HTTPS recycling certificate reference.
- Battery lifecycle coordination: second-life decisions retain reuse-assessment status; recycling/recovery decisions move assets to recycling; unsuitable decisions retire assets; recycling/recovery closeout retires the battery and appends lifecycle/audit events.
- Tenant-scoped paginated case list and case detail, role-gated mutations, audit events and React workspace for case creation, decision, handoff and closeout.

## API
- `GET /api/v1/end-of-life-cases?status=&page=&limit=` — tenant-scoped case list.
- `GET /api/v1/end-of-life-cases/:id` — tenant-scoped case detail.
- `POST /api/v1/batteries/:id/end-of-life-cases` — open a case for a battery already in `REUSE_ASSESSMENT` or `RECYCLING`.
- `PATCH /api/v1/end-of-life-cases/:id/decision` — record a human-reviewed disposition and rationale.
- `PATCH /api/v1/end-of-life-cases/:id/handoff` — record an accountable partner handoff.
- `PATCH /api/v1/end-of-life-cases/:id/close` — record closeout and recovered weight/certificate reference.

## Governance and boundaries
- Organization scope is derived from the authenticated principal; clients cannot choose a tenant. Mutations require owner, admin or operator roles.
- Evidence and certificate fields accept HTTPS references only. This workflow does not upload or host files, verify certificate authenticity, certify recycler licensing, calculate regulatory recovery rates or decide battery safety/reuse eligibility.
- Disposition is entered by an authorized human reviewer. A recorded decision is an operational record, not a technical safety determination. External recycler networks, chain-of-custody integrations and jurisdiction-specific regulatory reporting remain future integrations.
- Case transitions are one-way and audit-logged. A battery can have only one non-closed end-of-life case at a time.
