# UI Package

Reserved folder for future shared UI primitives.

Current shape:

- There is no shared UI runtime package here yet.
- App-specific UI currently lives under `apps/bedside-ui`, `apps/nurse-dashboard`, and `apps/admin-console`.
- Add shared components here only when two or more apps need the same presentational primitive.

Shared UI primitives for NORA apps.

Initial components should support:

- Zone badges.
- Request cards.
- Audit timeline snippets.
- Degraded-mode banners.
- Safe patient response displays.

Do not add patient-facing medical language here. Patient responses should come from approved policy.
