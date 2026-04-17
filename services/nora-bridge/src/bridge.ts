import {
  buildDeliveryResult,
  createAttemptAuditEvent,
  createResultAuditEvent,
} from "./audit.js";
import {
  validateAuditEvent,
  validateBridgeCommand,
  validateBridgeDeliveryResult,
  validateNurseTask,
} from "./contracts.js";
import type {
  AdapterType,
  BridgeAdapter,
  BridgeDispatchOutcome,
  BridgeDispatchRequest,
  BridgeService,
  RetryPolicy,
} from "./types.js";

const defaultRetryPolicy: RetryPolicy = {
  maxAttempts: 3,
  backoffMs: [1000, 5000],
};

function addMilliseconds(isoTimestamp: string, milliseconds: number) {
  return new Date(new Date(isoTimestamp).getTime() + milliseconds).toISOString();
}

function buildOutcome(input: {
  primaryResult: BridgeDispatchOutcome["primaryResult"];
  fallbackResult?: BridgeDispatchOutcome["fallbackResult"];
  auditEvents: BridgeDispatchOutcome["auditEvents"];
  deliveryLog: BridgeDispatchOutcome["deliveryLog"];
}): BridgeDispatchOutcome {
  const outcome: BridgeDispatchOutcome = {
    primaryResult: input.primaryResult,
    auditEvents: input.auditEvents,
    deliveryLog: input.deliveryLog,
  };

  if (input.fallbackResult) {
    outcome.fallbackResult = input.fallbackResult;
  }

  return outcome;
}

export function createBridgeService(options: {
  adapters: Record<AdapterType, BridgeAdapter>;
  retryPolicy?: RetryPolicy;
}): BridgeService {
  const retryPolicy = options.retryPolicy ?? defaultRetryPolicy;
  const idempotentResults = new Map<string, BridgeDispatchOutcome>();

  return {
    async dispatch(request: BridgeDispatchRequest): Promise<BridgeDispatchOutcome> {
      const command = validateBridgeCommand(request.command);
      const nurseTask = validateNurseTask(request.nurseTask);

      if (command.nurseTaskId !== nurseTask.nurseTaskId) {
        throw new Error("BridgeCommand nurseTaskId must match NurseTask nurseTaskId");
      }

      if (command.correlationId !== nurseTask.correlationId) {
        throw new Error("BridgeCommand correlationId must match NurseTask correlationId");
      }

      const prior = idempotentResults.get(command.idempotencyKey);
      if (prior) {
        return prior;
      }

      const adapter = options.adapters[command.adapterType];
      if (!adapter) {
        throw new Error(`Adapter ${command.adapterType} is not configured`);
      }

      const auditEvents = [];
      const deliveryLog = [];
      let terminalResult = validateBridgeDeliveryResult(
        buildDeliveryResult({
          bridgeCommandId: command.bridgeCommandId,
          correlationId: command.correlationId,
          adapterType: command.adapterType,
          status: "queued",
          attemptCount: 0,
          lastAttemptAt: command.createdAt,
        }),
      );

      for (let attempt = 1; attempt <= retryPolicy.maxAttempts; attempt += 1) {
        const attemptAudit = validateAuditEvent(createAttemptAuditEvent(command, nurseTask, attempt));
        auditEvents.push(attemptAudit);

        const delivery = await adapter.deliver({ command, nurseTask });
        const attemptedAt = new Date().toISOString();

        if (delivery.ok) {
          terminalResult = validateBridgeDeliveryResult(
            buildDeliveryResult({
              bridgeCommandId: command.bridgeCommandId,
              correlationId: command.correlationId,
              adapterType: command.adapterType,
              status: command.adapterType === "hl7_fhir_placeholder" ? "skipped" : "delivered",
              attemptCount: attempt,
              lastAttemptAt: attemptedAt,
            }),
          );
          deliveryLog.push(terminalResult);
          auditEvents.push(validateAuditEvent(createResultAuditEvent(command, nurseTask, terminalResult)));

          const outcome = buildOutcome({
            primaryResult: terminalResult,
            auditEvents,
            deliveryLog,
          });
          idempotentResults.set(command.idempotencyKey, outcome);
          return outcome;
        }

        if (!("error" in delivery)) {
          throw new Error("Adapter delivery returned an invalid failure shape");
        }

        const error = delivery.error;

        if (error.retryable && attempt < retryPolicy.maxAttempts) {
          const nextRetryAt = addMilliseconds(
            attemptedAt,
            retryPolicy.backoffMs[Math.min(attempt - 1, retryPolicy.backoffMs.length - 1)] ?? 1000,
          );

          terminalResult = validateBridgeDeliveryResult(
            buildDeliveryResult({
              bridgeCommandId: command.bridgeCommandId,
              correlationId: command.correlationId,
              adapterType: command.adapterType,
              status: "retrying",
              attemptCount: attempt,
              lastAttemptAt: attemptedAt,
              nextRetryAt,
              errorCode: error.code,
              errorMessage: error.message,
            }),
          );
          deliveryLog.push(terminalResult);
          auditEvents.push(validateAuditEvent(createResultAuditEvent(command, nurseTask, terminalResult)));
          continue;
        }

        terminalResult = validateBridgeDeliveryResult(
          buildDeliveryResult({
            bridgeCommandId: command.bridgeCommandId,
            correlationId: command.correlationId,
            adapterType: command.adapterType,
            status: nurseTask.zone === "red" ? "dead_letter" : "failed",
            attemptCount: attempt,
            lastAttemptAt: attemptedAt,
            errorCode: error.code,
            errorMessage: error.message,
          }),
        );
        deliveryLog.push(terminalResult);
        auditEvents.push(validateAuditEvent(createResultAuditEvent(command, nurseTask, terminalResult)));
        break;
      }

      let fallbackResult;
      if (nurseTask.zone === "red" && command.adapterType !== "manual_export") {
        const fallbackAdapter = options.adapters.manual_export;
        if (fallbackAdapter) {
          const fallbackCommand = validateBridgeCommand({
            ...command,
            bridgeCommandId: `${command.bridgeCommandId}_fallback_manual_export`,
            idempotencyKey: `${command.idempotencyKey}:fallback:manual_export`,
            adapterType: "manual_export",
            commandType: "trigger_emergency_escalation",
            payload: {
              sourceFailure: {
                errorCode: terminalResult.errorCode,
                errorMessage: terminalResult.errorMessage,
                adapterType: terminalResult.adapterType,
              },
            },
          });

          auditEvents.push(validateAuditEvent(createAttemptAuditEvent(fallbackCommand, nurseTask, 1)));
          const fallbackDelivery = await fallbackAdapter.deliver({
            command: fallbackCommand,
            nurseTask,
          });
          const attemptedAt = new Date().toISOString();

          if (fallbackDelivery.ok) {
            fallbackResult = validateBridgeDeliveryResult(
              buildDeliveryResult({
                bridgeCommandId: fallbackCommand.bridgeCommandId,
                correlationId: fallbackCommand.correlationId,
                adapterType: fallbackCommand.adapterType,
                status: "delivered",
                attemptCount: 1,
                lastAttemptAt: attemptedAt,
              }),
            );
          } else {
            if (!("error" in fallbackDelivery)) {
              throw new Error("Fallback adapter delivery returned an invalid failure shape");
            }

            fallbackResult = validateBridgeDeliveryResult(
              buildDeliveryResult({
                bridgeCommandId: fallbackCommand.bridgeCommandId,
                correlationId: fallbackCommand.correlationId,
                adapterType: fallbackCommand.adapterType,
                status: "dead_letter",
                attemptCount: 1,
                lastAttemptAt: attemptedAt,
                errorCode: fallbackDelivery.error.code,
                errorMessage: fallbackDelivery.error.message,
              }),
            );
          }
          deliveryLog.push(fallbackResult);
          auditEvents.push(validateAuditEvent(createResultAuditEvent(fallbackCommand, nurseTask, fallbackResult)));
        }
      }

      const outcome = buildOutcome({
        primaryResult: terminalResult,
        fallbackResult,
        auditEvents,
        deliveryLog,
      });
      idempotentResults.set(command.idempotencyKey, outcome);
      return outcome;
    },
  };
}
