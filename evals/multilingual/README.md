# Multilingual Evals

Owner: Safety + Product
Status: Runnable multilingual subset in `evals/multilingual/cases.json`.

Current focus
- multilingual operational request routing
- translation confirmation behavior
- urgency preservation under non-English phrasing
- audit trail preservation

Primary command
- `pnpm safety:eval:multilingual`
- `python3 evals/safety-harness/run_eval.py --cases evals/multilingual/cases.json`

Next expansion
- add amber and red multilingual cases beyond Spanish
- add transliterated and mixed-language prompts
