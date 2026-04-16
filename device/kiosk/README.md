# Kiosk

Owner:
- Device engineering with bedside UI support from frontend engineering.

Purpose:
- Lock the bedside UI into a resilient full-screen experience on bedside hardware or demo tablets.

Kiosk-mode note:
- Preferred launch path for the first prototype is Chromium in kiosk mode under a non-admin local account.
- Start the bedside UI on boot and relaunch the browser if it exits unexpectedly.
- Disable screen sleep during active sessions, but keep display-dimming policy configurable for pilot environments.
- Hide desktop chrome, tabs, address bar, and OS notifications.
- Provide an operator-only escape path through a protected maintenance keyboard sequence or SSH session.
- Pin the UI to a configured bedside URL and make ward/room/bed assignment visible in the operator header, not just browser config.
- Cache only static assets needed for startup; do not store long-term patient transcripts on the device.
- When the UI loses connection to the agent or backend, show approved degraded-mode messaging and a visible emergency fallback affordance.

Prototype deployment shape:
- systemd service for `nora-agent`
- systemd service for a local browser launcher
- optional local reverse proxy if bedside UI assets are served from the device

Next steps:
- Add an actual kiosk launch script and systemd unit templates once bedside UI runtime assumptions are finalized.
