import type {
  SafetyClient,
  WorkflowAssessment,
  WorkflowBedsideInput,
  WorkflowOrchestrator,
} from "./types.js";

export function createWorkflowOrchestrator(options: {
  safetyClient: SafetyClient;
  policyVersion: string;
  brokerVersion: string;
}): WorkflowOrchestrator {
  return {
    async processBedsideInput(
      input: WorkflowBedsideInput,
    ): Promise<WorkflowAssessment> {
      return options.safetyClient.assessBedsideInput(input);
    },
  };
}
