# Apps

User-facing and operator-facing web applications live here.

Primary owner: Frontend and Product Engineering

Owned surfaces:

- `bedside-ui/`: patient bedside interface.
- `nurse-dashboard/`: nurse task and escalation workflow.
- `admin-console/`: hospital, ward, device, user, and policy administration.
- `demo-control/`: controlled final-demo scenarios and operator controls.

Rules:

- Patient-facing text must come from approved response policies.
- Nurse-facing AI content must be labeled as AI-assisted.
- App code should consume shared contracts from `packages/contracts/`.

Current maintenance focus:

- Keep bedside, nurse, and admin surfaces thin over contracts, safety outputs, and workflow state.
- Keep live/demo fallback banners explicit so operators know when data is simulated.
- Treat `demo-control/` as demo scaffolding that exercises real production-like flows instead of bypassing them.
