# BatteryTrace architecture — Milestone 1

## Stack
- React, TypeScript and Vite for the operator workspace.
- Node.js, Express and TypeScript for the API.
- MongoDB with Mongoose for persistence; connection lifecycle is explicit.
- Zod validates runtime configuration. Pino provides structured, redacted logging.

## Runtime boundaries
The API exposes liveness and database readiness endpoints. Request parsing is bounded, security headers are enabled, CORS uses an explicit origin, and errors use a stable response envelope. The web workspace currently contains illustrative presentation data only.

## Planned domain boundaries
Milestone 2 will introduce tenant-aware identity and authorization, battery identity registry, ownership events, health observations, warranty and service records, and end-of-life assessments. Battery measurements must retain source, observation time, units and provenance. The platform does not claim live BMS telemetry, certified state-of-health estimation, regulatory passport compliance, or recycler integrations without verified external systems.

## Security considerations
Tenant context must come from authenticated membership, never a client-provided organization identifier. Sensitive identifiers and credentials must be redacted from logs. Evidence storage should use a dedicated private object-storage integration and metadata references rather than arbitrary public URLs.
