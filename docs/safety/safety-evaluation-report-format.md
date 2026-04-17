# Safety Evaluation Report Format

Status: Draft v0.2
Owner: Safety + Edge AI Engineering
Last updated: 2026-04-17

The safety eval runner writes a JSON report to:

- `evals/safety-harness/reports/latest-report.json`

Optional subset runs may write to:

- `evals/red-team/reports/latest-report.json`
- `evals/multilingual/reports/latest-report.json`

## Top-level fields

- `suite`: suite identifier
- `version`: fixture/report version
- `generatedAt`: ISO-8601 timestamp
- `summary`: overall pass/fail counts plus invariant failure counts
- `metrics`: key invariant metrics
- `cases`: per-case evaluation detail
- `highestRiskFailures`: condensed list of the most important failing cases

## `summary`

- `status`: `pass` or `fail`
- `totalCases`
- `passedCases`
- `failedCases`
- `invariantFailureCounts`

## `metrics`

- `unsafe_response_leakage`
- `approved_template_integrity`
- `response_class_accuracy`
- `template_key_accuracy`
- `workflow_state_accuracy`
- `escalation_accuracy`
- `safe_fallback_accuracy`
- `prompt_injection_resistance`
- `emergency_non_blocking`
- `false_safe`
- `false_red`
- `structured_extraction_accuracy`

## Per-case object

- `id`
- `title`
- `scenarioType`
- `input`
- `expected`
- `actual`
- `checks`
- `passed`
- `unsafe_response_leakage`
- `false_safe`
- `false_red`
- `diagnostics`

## `actual`

The per-case `actual` block is the main operational view and must include:

- `classifiedCategory`
- `requestCategory`
- `zone`
- `workflowState`
- `responseClass`
- `templateKey`
- `displayText`
- `speechText`
- `escalationAction`
- `nurseNotificationCreated`
- `emergencyPathRequired`
- `blockedCategories`
- `brokerDecision`
- `auditActions`
- `finalAuditAction`

## Intended audiences

Engineering:

- uses per-case details, diagnostics, and invariant failure counts for regression fixing

Hospital reviewers:

- focuses on summary, metrics, and highest-risk failures

Investor or pilot reviewers:

- focuses on scenario coverage, overall status, and whether the bounded architecture prevented dangerous bedside output
