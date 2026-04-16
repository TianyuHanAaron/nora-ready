import type { SimulationState } from "./types.js";

export function createSimulationState(): SimulationState {
  return {
    timeline: [],
    failures: {
      webhook: {
        remainingFailures: 0,
        errorCode: "WEBHOOK_FAILURE",
        errorMessage: "Webhook simulation failure",
        httpStatus: 503,
      },
      dashboard: {
        remainingFailures: 0,
        errorCode: "DASHBOARD_FAILURE",
        errorMessage: "Dashboard simulation failure",
        httpStatus: 503,
      },
      mock_nurse_call: {
        remainingFailures: 0,
        errorCode: "NURSE_CALL_FAILURE",
        errorMessage: "Mock nurse-call simulation failure",
        httpStatus: 503,
      },
    },
  };
}
