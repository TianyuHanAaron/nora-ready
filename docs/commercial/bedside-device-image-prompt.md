# NORA Bedside Device Image Brief

## Purpose

This file is the source-of-truth prompt brief for generating a commercial illustration of the NORA bedside device.

The goal is a high-realism presentation image that shows NORA being used in a hospital ward while keeping the device design minimal and credible.

## Intended asset

- Asset type: commercial presentation image
- Output format: PNG
- Primary use: investor deck, commercial one-pager, teammate briefing
- Style target: photorealistic product-in-scene render

## Image objective

Generate a highly realistic hospital bedside scene showing the NORA bedside device plugged in and actively being used near a patient bed.

The image should communicate:

- believable bedside deployment
- minimalist industrial design
- clear physical controls
- healthcare credibility
- calm, premium product positioning

## Device design requirements

The NORA device in the image should be:

- minimalist
- matte white or soft off-white
- softly rounded rectangular enclosure
- compact and premium-looking
- mounted or placed beside a hospital bed
- clearly plugged in with a neat cable or power/network connection visible

Visible hardware details must include:

- one large main button
- a visible green LED status light or LED ring
- a small microphone opening or microphone pinhole array

Optional but acceptable details:

- subtle speaker perforation
- a small emergency indicator area
- clean mounting hardware

Avoid:

- large touchscreen-dominant appearance
- consumer smart-speaker look
- sci-fi shapes
- excessive branding
- cluttered controls
- cartoon styling

## Scene requirements

The scene should show:

- a modern hospital ward bedside
- a patient in bed or partially visible at bedside
- the NORA device positioned naturally near the patient
- the device clearly in use or just used
- realistic medical-room lighting and materials

The ward should feel:

- clean
- bright but calm
- modern
- credible
- not luxurious hotel-like
- not dark or futuristic

## Composition requirements

Preferred composition:

- medium close shot focused on the bedside device
- enough room to clearly show the hospital-bed context
- the main button, LED, and microphone must be readable
- optional patient hand near or pressing the device
- shallow depth of field is acceptable if the device remains crisp

## Mood and visual direction

Desired mood:

- calm
- reassuring
- premium
- functional
- high-trust

Lighting direction:

- natural daylight or soft clinical ambient lighting
- realistic reflections and textures
- no dramatic cinematic darkness

## Exact generation prompt

Use this prompt for the final PNG generation:

```text
Use case: photorealistic-natural
Asset type: investor deck / commercial presentation image
Primary request: a highly realistic hospital bedside scene showing the NORA bedside device plugged in and actively being used next to a patient bed
Scene/backdrop: modern hospital ward room, clean clinical environment, realistic bed linens, bedside rail, subtle medical equipment in background, believable hospital lighting
Subject: a minimalist NORA bedside device mounted or placed beside the bed, matte white enclosure, softly rounded rectangular form, one large primary button, visible green LED status light or LED ring, small microphone pinhole array, subtle speaker perforation, clean cable connection visible
Style/medium: photorealistic product-in-scene photography
Composition/framing: medium close shot focused on the device while still showing the hospital bed context, optional patient hand reaching toward or pressing the button, device details sharp and easy to read
Lighting/mood: calm, bright, soft clinical daylight, premium but realistic
Color palette: white, soft grey, muted hospital neutrals, subtle green LED accent
Materials/textures: matte medical-grade plastic, clean fabric bedding, brushed metal or coated mount details, realistic hospital surfaces
Constraints: no large touchscreen focus, no sci-fi design, no cartoon look, no flashy branding, no futuristic holograms, no consumer smart speaker styling, no cluttered environment, keep the device minimalist and credible
Avoid: text-heavy render, watermark, extra buttons, glowing fantasy effects, robotic appearance, exaggerated medical machinery
```

## Short version prompt

If a shorter prompt is needed:

```text
Photorealistic hospital bedside scene with a minimalist white NORA bedside device plugged in and mounted beside a patient bed, one large button, visible green LED light, small microphone holes, calm modern clinical ward, premium but realistic industrial design, focused product shot with patient context, no sci-fi styling.
```

## Negative prompt guidance

If the image model supports negative prompts, use:

```text
cartoon, illustration, futuristic, sci-fi, smart speaker, home assistant, excessive branding, touchscreen-heavy, cyberpunk, cluttered hospital room, toy-like device, exaggerated glow, extra controls, unrealistic proportions
```

## Best usage note

The best version of this image is not a flashy concept rendering. It should look like a believable near-future hospital product photo.

## Exact CLI command

Once `OPENAI_API_KEY` is exported, this command will generate the PNG into the repo:

```bash
python3 /Users/hantianyu/.codex/skills/.system/imagegen/scripts/image_gen.py generate \
  --prompt "Photorealistic hospital bedside scene with a minimalist white NORA bedside device plugged in and mounted beside a patient bed, one large button, visible green LED light, small microphone holes, calm modern clinical ward, premium but realistic industrial design, focused product shot with patient context, no sci-fi styling." \
  --use-case "photorealistic-natural" \
  --scene "modern hospital ward room, clean clinical environment, realistic bed linens, bedside rail, subtle medical equipment in background" \
  --subject "a minimalist NORA bedside device mounted or placed beside the bed, matte white enclosure, softly rounded rectangular form, one large primary button, visible green LED status light or LED ring, small microphone pinhole array" \
  --style "photorealistic product-in-scene photography" \
  --composition "medium close shot focused on the device while still showing the hospital bed context, optional patient hand reaching toward or pressing the button" \
  --lighting "calm, bright, soft clinical daylight, premium but realistic" \
  --palette "white, soft grey, muted hospital neutrals, subtle green LED accent" \
  --materials "matte medical-grade plastic, clean fabric bedding, realistic hospital surfaces" \
  --constraints "no large touchscreen focus, no sci-fi design, no cartoon look, no flashy branding, keep the device minimalist and credible" \
  --negative "text-heavy render, watermark, extra buttons, glowing fantasy effects, robotic appearance, exaggerated medical machinery" \
  --out assets/device-concept-images/nora-bedside-device-concept.png
```
