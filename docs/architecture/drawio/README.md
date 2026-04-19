# Draw.io Maps

This folder contains the current NORA architecture diagrams in draw.io / diagrams.net format.

The architecture set has been simplified into three broader diagrams so mixed technical and non-technical readers can understand the project in the right order without opening six or seven separate maps.

Current diagram set:

1. `system-context/`
2. `runtime-and-data-flow/`
3. `deployment-and-device-path/`

Suggested reading order:

1. Start with `system-context/` to understand where NORA sits.
2. Open `runtime-and-data-flow/` to understand how the software prototype works.
3. Open `deployment-and-device-path/` to understand current deployment reality versus the future bedside-device direction.

All three diagrams use medium-technical labeling:

- functional labels for readability
- repo paths where they help orientation
- clear distinction between current software reality and future device direction

The diagrams are meant to complement the architecture markdown in `docs/architecture/`, not replace it.
