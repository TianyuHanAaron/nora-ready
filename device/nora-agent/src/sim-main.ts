import { createNoraDeviceAgent } from "./agent.js";

const agent = createNoraDeviceAgent({
  assignment: {
    deviceId: "device_demo_ward_a_101_b",
    wardId: "ward_a",
    roomId: "room_101",
    bedId: "bed_b",
  },
  transport: {
    async deliver() {
      return {
        type: "accepted",
        reference: "demo-delivery",
      };
    },
  },
});

const blanketRequest = await agent.captureTextInput({
  rawText: "I need another blanket",
  locale: "en-AU",
  metadata: {
    scenario: "standalone_device_agent_demo",
  },
});

const healthEvent = await agent.emitHealthEvent();

console.log(
  JSON.stringify(
    {
      blanketRequest,
      healthEvent,
      snapshot: agent.getSnapshot(),
    },
    null,
    2,
  ),
);
