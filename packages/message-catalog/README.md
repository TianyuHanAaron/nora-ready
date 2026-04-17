# Message Catalog

Approved bedside response classes, template keys, and locale-aware message definitions for NORA.

Purpose:

- keep patient-facing output inside an approved catalog
- share one response vocabulary across workflow, API, bedside, and tests
- separate request understanding from bedside wording

Current scope:

- response classes
- template keys
- default `en-AU` bedside messages
- helper functions for validation and lookup
- shared `displayText` and `speechText` so bedside screen text and spoken prompts reuse the same approved template keys

Rules:

- patient-facing wording must come from this package or an explicitly versioned successor
- response classes stay small and operational
- medical advice templates are forbidden
