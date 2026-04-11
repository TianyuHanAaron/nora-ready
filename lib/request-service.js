import { randomUUID } from 'node:crypto';

import { createRequest, getRequestById, listRequests, mutateRequest } from './store.js';
import { createInitialRequest, enrichRequest, sortRequests } from './triage.js';

const ALLOWED_STATUSES = new Set(['new', 'acknowledged', 'in_progress', 'answered', 'resolved']);

export function getHealthStatus() {
  return {
    ok: true,
    project: 'NORA MVP',
    aiConfigured: Boolean(process.env.OPENAI_API_KEY)
  };
}

export async function createPatientRequest(payload) {
  const record = createInitialRequest({
    id: randomUUID(),
    patientName: payload.patientName,
    roomNumber: payload.roomNumber,
    preferredLanguage: payload.preferredLanguage,
    mode: payload.mode,
    transcript: payload.transcript
  });

  await createRequest(record);
  void queueEnrichment(record.id);

  return {
    request: record,
    acknowledgement: record.patientMessage
  };
}

function queueEnrichment(requestId) {
  setTimeout(async () => {
    try {
      const current = await getRequestById(requestId);
      if (!current || current.aiStatus === 'completed') {
        return;
      }

      const enriched = await enrichRequest(current);

      await mutateRequest(requestId, (existing) => {
        if (!existing) {
          return existing;
        }

        const now = new Date().toISOString();

        return {
          ...existing,
          ...enriched,
          updatedAt: now,
          aiStatus: 'completed',
          auditLog: [
            ...existing.auditLog,
            {
              at: now,
              type: 'ai_enrichment_completed',
              note: enriched.aiError
                ? `AI enrichment fell back to heuristics: ${enriched.aiError}`
                : `AI enrichment completed with provider ${enriched.aiProvider}.`
            }
          ]
        };
      });
    } catch (error) {
      console.error('Failed to enrich request', error);
    }
  }, 0);
}

export async function listRequestsWithStats() {
  const requests = sortRequests(await listRequests());
  const stats = requests.reduce(
    (accumulator, item) => {
      accumulator.total += 1;
      accumulator[item.status] = (accumulator[item.status] || 0) + 1;

      if (item.priority === 'P1 Critical') {
        accumulator.critical += 1;
      }

      if (item.mentalHealthRisk === 'high') {
        accumulator.mentalHealthHighRisk += 1;
      }

      return accumulator;
    },
    {
      total: 0,
      critical: 0,
      mentalHealthHighRisk: 0
    }
  );

  return { requests, stats };
}

export async function updateRequestStatus(requestId, payload) {
  const nextStatus = typeof payload.status === 'string' ? payload.status.trim() : '';
  const assignedTo = typeof payload.assignedTo === 'string' ? payload.assignedTo.trim() : '';

  if (!ALLOWED_STATUSES.has(nextStatus)) {
    const error = new Error('Unsupported status');
    error.statusCode = 400;
    throw error;
  }

  const updated = await mutateRequest(requestId, (current) => {
    if (!current) {
      return current;
    }

    const now = new Date().toISOString();

    return {
      ...current,
      status: nextStatus,
      assignedTo: assignedTo || current.assignedTo || '',
      updatedAt: now,
      auditLog: [
        ...current.auditLog,
        {
          at: now,
          type: 'status_changed',
          note: assignedTo
            ? `Status changed to ${nextStatus} by ${assignedTo}.`
            : `Status changed to ${nextStatus}.`
        }
      ]
    };
  });

  if (!updated) {
    const error = new Error('Request not found');
    error.statusCode = 404;
    throw error;
  }

  return { request: updated };
}

export async function getRequest(requestId) {
  const record = await getRequestById(requestId);

  if (!record) {
    const error = new Error('Request not found');
    error.statusCode = 404;
    throw error;
  }

  return { request: record };
}
