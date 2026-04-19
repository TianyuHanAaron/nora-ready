# System Context Map

This folder contains:

- `system-context.drawio`

## What This Map Shows

This is the broadest architecture view in the drawio set.

It shows where NORA sits between:

- patients at the bedside
- ward staff
- admin and operational users
- the surrounding hospital workflow environment

It also shows the main visible product surfaces:

- bedside UI
- nurse dashboard
- admin console

## How To Read It

Read the diagram from the outside in:

- people and environment on the edges
- NORA product surfaces in the middle
- hospital and integration boundary on the far side

This diagram is about system position, not internal runtime flow.

## Main Takeaway

NORA is a bounded bedside communication and workflow layer. It helps turn patient requests into structured staff-visible work, but it does not replace clinicians or hospital emergency infrastructure.
