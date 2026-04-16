import type { BedsideInputEvent, DeliveryAttempt, DeviceTransport } from "./types.js";

export function createScriptedTransport(script: DeliveryAttempt[]): DeviceTransport {
  const queue = [...script];
  let acceptedCount = 0;

  return {
    async deliver(_event: BedsideInputEvent): Promise<DeliveryAttempt> {
      const next = queue.shift();
      if (!next) {
        acceptedCount += 1;
        return {
          type: "accepted",
          reference: `delivery_${acceptedCount}`,
        };
      }

      if (next.type === "accepted") {
        acceptedCount += 1;
        return {
          type: "accepted",
          reference: next.reference ?? `delivery_${acceptedCount}`,
        };
      }

      return next;
    },
  };
}
