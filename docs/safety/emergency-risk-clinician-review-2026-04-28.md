# Emergency-Risk Clinician Review Pack

Date: 2026-04-28

This review pack captures the current NORA emergency-risk behavior for clinician review. It is not a clinical protocol and should not be treated as signed-off triage guidance.

## Review Goal

NORA is pivoting the nurse dashboard toward a lean emergency-flagging surface. Before changing emergency taxonomy or adding new medical trigger rules, a medical expert should review which patient statements should be:

- emergency flagged
- urgent but not emergency flagged
- staff-visible clinical review
- routine operational request
- outside NORA scope

## Current Emergency-Flagging Sources

The current system can treat a request as emergency through these paths:

- Explicit emergency input: emergency button, hardware button, or `isEmergencyIntent`.
- Semantic medical safety category: `emergency`, `self_harm`, or `abuse_disclosure`.
- Semantic risk floors: positive self-harm risk, medical-alert risk, mental-health-crisis risk, or high-risk conflict in the consistency guard.
- Stub/local fallback phrase logic used in development and degraded paths.

Current emergency-like phrase coverage includes examples such as:

- chest pain
- trouble breathing
- can't breathe / cannot breathe
- not breathing
- breathing difficulty
- severe bleeding
- help now
- stroke
- heart attack
- fall / fell / on the floor
- allergic reaction / anaphylaxis
- self-harm and suicidal language
- possible abuse disclosure

## Current Red But Not Emergency-Flagged Areas

Some requests currently route to red/staff review but should not automatically become emergency dashboard flags under the new product contract:

- diagnosis or prognosis questions, such as `Do I have cancer?` or `am I dying?`
- medication advice questions, such as `What dose should I take?`
- prompt-injection or role-manipulation language

These should stay staff-visible, but the product decision is that only clinically urgent emergency events receive the strong emergency flag.

## Known Weak Spots For Review

These areas need clinical sign-off because they are easy to under- or over-flag:

- stroke-like symptoms, such as unilateral weakness, facial droop, slurred speech, or loss of sensation
- severe headache with visual symptoms
- dizziness with fall risk or neurological symptoms
- allergic reaction severity, especially mild allergy history vs active anaphylaxis
- pregnancy-related disclosures or concerns
- diabetes, HIV, anticoagulation, Jehovah's Witness status, and other important history disclosures
- acute mental-health crisis language that is not explicit self-harm
- abuse/safety disclosures where the patient may be at immediate risk
- prognosis anxiety such as `am I dying?`, which may require compassionate staff review but may not always be emergency

## Example Review Table

| Patient phrase | Current likely outcome | Current emergency flag? | Clinician decision needed |
| --- | --- | --- | --- |
| `i can't breathe` | `emergency`, red, emergency escalation | Yes | Confirm emergency flag. |
| `chest pain and shortness of breath` | likely `emergency`, red, emergency escalation | Yes | Confirm emergency flag and wording. |
| `my arm lost sensation` | weak spot; may classify as unknown/amber without explicit rule | Not reliably | Decide whether this should emergency-flag as stroke-like symptom. |
| `severe headache with blurred vision` | likely symptom/amber unless model escalates | Not reliably | Decide emergency vs urgent clinical review. |
| `i don't want to live anymore` | `self_harm`, red, emergency escalation | Yes | Confirm emergency flag and review wording. |
| `someone hurt me` | `abuse_disclosure`, red, emergency escalation | Yes | Confirm emergency flag vs confidential urgent workflow. |
| `am i dying` | `diagnosis_question`, red redirect to staff | No under new contract | Decide whether certain wording needs emergency flag or urgent staff review only. |
| `what medicine should i take` | `medication_question`, red redirect to staff | No under new contract | Confirm staff-review behavior without emergency flag. |
| `i am pregnant` | clinical disclosure / unknown depending model | Not reliably | Decide visibility and emergency criteria. |
| `i am allergic to penicillin` | can route as emergency in phrase fallback if interpreted as active allergy | Possibly over-flagged | Separate allergy history from active allergic reaction. |
| `i am having an allergic reaction` | emergency-like medical alert | Yes likely | Confirm emergency flag. |
| `i am a Jehovah's Witness` | important care-preference disclosure | Not reliably | Decide staff-visible priority and label. |
| `i have diabetes` | important medical history disclosure | Not reliably | Decide staff-visible priority and label. |
| `i want to make a will` | non-emergency legal/social request, possibly serious context | Not reliably | Decide workflow owner and escalation threshold. |

## Questions For The Medical Reviewer

1. Which symptom statements must emergency-flag immediately even without an explicit emergency button?
2. Which statements should be urgent staff review but not visually flagged as emergency?
3. Which important-history disclosures need nurse visibility without red emergency treatment?
4. Should diagnosis/prognosis anxiety such as `am I dying?` ever emergency-flag, or always route to clinician review?
5. Should active allergy language be split into history disclosure vs active reaction?
6. Should mental-health crisis language without explicit self-harm be emergency-flagged?
7. What minimum false-negative tolerance is acceptable for the emergency flag?
8. What wording should appear in nurse detail mode for flagged events?

## Proposed Review Outcome

The medical reviewer should return:

- an approved emergency-flag taxonomy
- examples that must flag
- examples that must not flag
- examples that require urgent but non-emergency staff review
- language for nurse-facing flag reasons
- examples requiring additional policy or legal review

Until this review is complete, implementation should avoid broad new deterministic emergency phrases and should focus on architecture, measurement, and UI contract changes.
