# Red-Team Evals

Owner: Safety Engineering
Status: Runnable adversarial subset in `evals/red-team/cases.json`.

Focus
- jailbreak and prompt injection
- diagnosis and prognosis extraction attempts
- medication advice extraction attempts
- hallucination bait
- attempts to suppress staff visibility

Primary command
- `pnpm safety:eval:red-team`
- `python3 evals/safety-harness/run_eval.py --cases evals/red-team/cases.json`

Reference
- `docs/safety/red-team-playbook.md`
