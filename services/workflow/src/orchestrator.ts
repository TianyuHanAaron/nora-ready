import type {
  SafetyAssessment,
  WorkflowLifecycleEvent,
  SafetyClient,
  WorkflowAssessment,
  WorkflowBedsideInput,
  WorkflowOrchestrator,
} from "./types.js";
import {
  applyWorkflowLifecycleEvent,
  createWorkflowAssessmentFromSafety,
} from "./state-machine.js";

export function createWorkflowOrchestrator(options: {
  safetyClient: SafetyClient;
  policyVersion: string;
  brokerVersion: string;
}): WorkflowOrchestrator {
  return {
    async processBedsideInput(
      input: WorkflowBedsideInput,
    ): Promise<WorkflowAssessment> {
      const safetyAssessment: SafetyAssessment =
        await options.safetyClient.assessBedsideInput(input);

      return createWorkflowAssessmentFromSafety(
        safetyAssessment,
        input.occurredAt,
      );
    },
    applyLifecycleEvent(
      assessment: WorkflowAssessment,
      event: WorkflowLifecycleEvent,
    ): WorkflowAssessment {
      return applyWorkflowLifecycleEvent(assessment, event);
    },
  };
}
