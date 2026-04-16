import { runDemoScenario } from "./simulator.js";

const scenario = process.argv[2] ?? "offline-recovery";

const result = await runDemoScenario({
  scenario:
    scenario === "offline-recovery" ||
    scenario === "emergency-only" ||
    scenario === "kiosk-freeze" ||
    scenario === "agent-heartbeat-loss" ||
    scenario === "buffer-pressure"
      ? scenario
      : "offline-recovery",
  assignment: {
    deviceId: "device_demo_ward_a_101_b",
    wardId: "ward_a",
    roomId: "room_101",
    bedId: "bed_b",
  },
});

console.log(JSON.stringify(result, null, 2));
