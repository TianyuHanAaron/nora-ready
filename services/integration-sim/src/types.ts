export type SimulationChannel = "webhook" | "dashboard" | "mock_nurse_call";

export type DeliveryFailureMode = {
  remainingFailures: number;
  errorCode: string;
  errorMessage: string;
  httpStatus: number;
};

export type TimelineEntry = {
  channel: SimulationChannel;
  receivedAt: string;
  correlationId?: string;
  bridgeCommandId?: string;
  payload: Record<string, unknown>;
};

export type SimulationState = {
  timeline: TimelineEntry[];
  failures: Record<SimulationChannel, DeliveryFailureMode>;
};

export type IntegrationSimulatorServerOptions = {
  state?: SimulationState;
};
