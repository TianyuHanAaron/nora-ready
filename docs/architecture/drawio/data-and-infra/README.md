# Data & Infra Map

This folder contains:

- `data-and-infra.drawio`

## What This Map Shows

This map explains where NORA stores information and how the software is deployed.

It is about the operational foundation of the product rather than the user-facing experience.

## Main Parts Of This Map

- `PostgreSQL`
  This is the main database. It stores requests, nurse tasks, audit records, announcements, and configuration data.

- `Redis`
  This supports runtime coordination such as cache or queue-related behavior.

- `infra/deployment`
  This contains deployment layouts, compose files, environment examples, and deployment checks for different operating contexts.

- `infra/edge-appliance`
  This points toward the future physical-device and ward-edge deployment model.

## Why This Map Matters

People sometimes focus only on the visible product and forget that a serious system also needs a strong operational base.

This map exists to show that NORA is not just a demo interface. It has:

- persistent storage
- operational configuration
- deployment layouts
- a path toward physical-device deployment

## What Non-Technical Teammates Should Notice

The biggest non-technical point is that reliability does not come only from the AI or the UI.

Reliability also comes from:

- storing the right information
- deploying the system consistently
- having a clear infrastructure plan

## Plain-Language Summary

This map shows the storage and deployment backbone that helps NORA behave like a real product instead of a loose demo.
