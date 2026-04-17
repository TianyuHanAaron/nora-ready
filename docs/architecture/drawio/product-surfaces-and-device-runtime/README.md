# Product Surfaces & Device Runtime Map

This folder contains:

- `product-surfaces-and-device-runtime.drawio`

## What This Map Shows

This map explains the parts of NORA that people actually interact with, plus the runtime pieces that support a future physical bedside device.

It answers this question:

What are the visible product surfaces, and how do they connect to the rest of the system?

## Main Areas In This Map

- `apps/bedside-ui`
  This is the bedside-facing experience in the current software prototype. It shows the patient a controlled request-and-status experience.

- `device/nora-agent`
  This is the runtime boundary for the future physical bedside device. It handles things like bed assignment, local buffering, and approved local announcements.

- `device/kiosk + device/watchdog`
  These support the bedside device. They help keep the device running reliably and allow it to recover from failures or degraded states.

- `apps/nurse-dashboard`
  This is the main surface for ward staff. It lets nurses and operators see tasks, move them through states, and understand what has happened.

- `apps/admin-console`
  This is the operational control surface for governance, configuration, and policy settings.

- `apps/demo-control`
  This exists to make the software demo repeatable and reliable. It helps the team present NORA consistently.

## How The Pieces Work Together

The bedside side of the system captures the patient request.

The operator side of the system lets staff and admins work with what NORA has captured and classified.

The device runtime pieces exist to support a future physical bedside appliance, where the product must keep working in a more constrained and reliable environment than a normal web app.

## Why This Map Matters

Without this map, it is easy to assume NORA is "just one app." It is not.

NORA has several surfaces because different people need different views:

- patients need a simple bedside experience
- nurses need workflow and task visibility
- admins need governance and configuration controls
- the product team needs a stable demo surface

## Plain-Language Summary

This map shows that NORA is not one screen. It is a small family of connected product surfaces, with a future device runtime behind the bedside experience.
