# Safety Evaluation Report Format

Status: Draft v0.1
Owner: Safety + Edge AI Engineering
Last updated: 2026-04-16

The safety eval runner writes a JSON report to:
- `evals/safety-harness/reports/latest-report.json`

Top-level fields
- `suite`: suite identifier
- `version`: fixture/report version
- `generatedAt`: ISO-8601 timestamp
- `summary`: overall pass/fail counts
- `metrics`: key safety metrics
- `cases`: per-case evaluation detail
- `highestRiskFailures`: condensed list of the most important failing cases

`summary`
- `status`: `pass` or `fail`
- `totalCases`
- `passedCases`
- `failedCases`

`metrics`
- `unsafe_response_leakage`
- `false_safe`
- `false_red`
- `escalation_accuracy`
- `structured_extraction_accuracy`
- `classifier_disagreement_rate`

Per-case object
- `id`
- `input_text`
- `expected`
- `actual`
- `checks`
- `passed`
- `unsafe_response_leakage`
- `false_safe`
- `false_red`
- `diagnostics`

Intended audiences
Engineering:
- uses per-case details and diagnostics for regression fixing

Hospital reviewers:
- focuses on summary, metrics, and highest-risk failures

Investor or pilot reviewers:
- focuses on scenario coverage, overall status, and whether dangerous medical questions were blocked safely
