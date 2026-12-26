# Workspace Notes for LendGrid Mobile & Ecosystem

- Ecosystem architecture, cross-repo API contracts, and business rules are documented in [LENDGRID_ECOSYSTEM_NOTES.md](file:///t:/f2-projects/f2docs/LENDGRID_ECOSYSTEM_NOTES.md).
- Keep `LENDGRID_ECOSYSTEM_NOTES.md` updated whenever cross-repo workflows, schemas, or API contracts change.
- Key mobile invariants:
  - `coreApi` targets `f2fintech-server` (`EXPO_PUBLIC_CORE_REST_URL`); `restApi` targets `f2fintech-admin-server` (`EXPO_PUBLIC_ADMIN_API_URL`).
  - Customers are deduplicated by `f2fintech-server` (`/create-customer`), while `customer_document` records must always be scoped per application via `customer_application_id`.
  - In `MultiStepApplicationForm.tsx`, create mode (`editMode = false`) must never auto-populate previous customer documents; `create-document` runs after `create-application` returns `applicationId`.
