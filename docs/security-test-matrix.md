# BatteryTrace security test matrix

This matrix separates current automated evidence from the remaining security assurance work. A missing-token HTTP test proves the authentication middleware rejects anonymous access; it does not prove that a valid authenticated principal cannot cross tenant boundaries or bypass role checks.

## Current automated evidence

| Area | Automated coverage | Scope / limitation |
|---|---|---|
| Password handling | Unit tests for salted scrypt hashes and password verification | Does not exercise registration/login persistence |
| Access tokens | Unit tests for valid token, tampering and malformed token | Does not test expiry/revocation against HTTP routes |
| Refresh token primitive | Unit tests for opaque token generation and deterministic digest | Does not test rotation/replay concurrency or DB persistence |
| End-of-life lifecycle | Unit tests for allowed forward transitions | Does not cover concurrent multi-document state changes |
| HTTP authentication | Parameterized Supertest missing-token checks across 20 protected route/method combinations | Establishes 401 boundary only; no authenticated role/tenant assertions |
| HTTP foundation | Liveness, readiness response shape and stable 404 envelope | Readiness checks MongoDB state, not recovery behavior |
| Authenticated tenant integration | MongoDB-backed two-tenant tests cover battery registry, lifecycle, observation, service, end-of-life case and audit isolation; foreign object IDs return not-found | Additional route-by-route assurance and concurrent workflow tests remain necessary |
| Membership and session lifecycle | Current database role is reloaded for each request; membership removal invalidates an existing access token; concurrent refresh rotation permits only one claimant, replay and logout revocation are tested | Does not replace an independent session-security review or distributed load/race testing |
| CI | Typecheck, MongoDB-backed tests, production dependency audit and build workflow | Evidence applies only to the exact checked revision |

## Protected route matrix

Anonymous requests are expected to receive 401 for:
- Identity: \`GET /api/v1/auth/me\`
- Battery registry: \`POST/GET /api/v1/batteries\`, \`GET/PATCH /api/v1/batteries/:id\`
- Lifecycle: \`POST/GET /api/v1/batteries/:id/events\`
- Observations: \`POST/GET /api/v1/batteries/:id/observations\`
- Service records: \`POST/GET /api/v1/batteries/:id/service-records\`
- End-of-life: case list, create, detail, decision, handoff and closeout
- Analytics: portfolio and battery health trend
- Audit: \`GET /api/v1/audit-events\`

Public routes intentionally excluded: liveness/readiness and registration/login/refresh/logout.

## Prioritized security gaps

### P0 — required before sensitive production use
- Add database-backed tests with two organizations and two principals; prove cross-tenant list/detail/update/event/observation/service/case/audit access is impossible for every resource type.
- Exercise object-ID substitution on every nested battery and end-of-life case route; verify foreign-tenant identifiers cannot reveal resource existence.
- Build an authenticated role matrix for owner, admin, operator and any other supported roles across all mutations and reads. Verify role claims are derived from current membership and membership revocation takes effect as intended.
- Test attempts to inject/override organization, actor, role and membership fields through body, query, headers and path.
- Exercise registration/login/refresh/logout end-to-end, including expired token, replay of a rotated refresh token, concurrent refresh requests, logout idempotency and membership removal. The new suite covers concurrent refresh, replay, logout and membership removal; expiry and broader session-family behavior remain outstanding.
- Test duplicate battery identifiers under concurrent creation and ensure unique-index races return consistent 409 responses.
- Test atomicity across battery updates, lifecycle events, end-of-life decisions, handoff, closeout and audit writes; verify a failed later write cannot leave partially committed business state.
- Test concurrent case decision/handoff/closeout requests and ensure conditional state transitions prevent duplicate or out-of-order processing.
- Verify audit events cannot be altered/deleted through application or database access paths and are emitted only for committed transitions.

### P1 — workflow and operational assurance
- Test every Zod schema boundary, malformed ObjectIds, strict unknown-field rejection, oversized JSON bodies and hostile evidence URLs.
- Test evidence URL validation against non-HTTPS schemes, malformed URLs, excessive reference counts and long descriptions; define safe-link preview/SSRF policy before dereferencing URLs.
- Test pagination limits, regex search escaping, filter validation and analytics date-range boundaries.
- Test reported SOH/cycle-count observation ordering, units, provenance and explicit non-certification language.
- Test service-record and warranty summary edge cases, multiple warranty records, expiry boundaries and duplicate records.
- Verify structured logs never include passwords, access tokens, refresh tokens or sensitive evidence payloads.
- Test readiness on MongoDB disconnect/reconnect and graceful shutdown; add rate limiting for registration/login/refresh.
- Add dependency and secret scanning, backup/restore exercises and retention controls.

### P2 — resilience and governance
- Add property-based tests for lifecycle and end-of-life state machines.
- Define evidence retention, audit retention, privacy and incident-response procedures.
- Add contract tests before introducing OEM/BMS, telematics, recycler or digital-passport integrations.
- Conduct independent threat modelling and penetration testing before making security certification claims.

## Interpretation

Current tests are a useful regression baseline, not proof of comprehensive security. Anonymous 401 checks do not establish tenant isolation, complete RBAC enforcement, transaction safety, audit immutability, diagnostic accuracy, regulatory compliance or production readiness. Close P0 gaps with authenticated database-backed integration tests before making those claims.
