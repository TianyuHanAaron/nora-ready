'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';

function formatTime(value) {
  return new Date(value).toLocaleString();
}

function renderFlags(request) {
  return [
    ...(request.signals?.emergencyKeywords || []),
    ...(request.signals?.urgentKeywords || []),
    ...(request.signals?.mentalHealthKeywords || []),
    ...(request.signals?.escalationFlags || []),
    ...(request.vitals?.flags || [])
  ];
}

function RequestCard({ request, assignedTo, onStatusChange }) {
  const flags = renderFlags(request);
  const assignedLabel = request.assignedTo ? `Assigned to ${request.assignedTo}` : 'Unassigned';
  const actions = [
    ['acknowledged', 'Acknowledge'],
    ['in_progress', 'In progress'],
    ['resolved', 'Resolve']
  ];

  return (
    <article className={`request-card ${request.priority === 'P1 Critical' ? 'critical-card' : ''}`}>
      <div className="request-header">
        <div>
          <div className="status-badges">
            <span className="pill">{request.priority}</span>
            <span className="pill neutral">{request.mode === 'emergency' ? 'Emergency' : 'General'}</span>
            <span className="pill soft">{request.status.replaceAll('_', ' ')}</span>
          </div>
          <h3>
            {request.patientName} · {request.roomNumber}
          </h3>
          <p className="muted">
            {assignedLabel} · {formatTime(request.createdAt)}
          </p>
        </div>

        <div className="request-actions">
          {actions.map(([status, label]) => (
            <button
              key={status}
              className={`action-button ${request.status === status ? 'active' : ''}`}
              type="button"
              onClick={() => onStatusChange(request.id, status, assignedTo)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="request-grid">
        <div className="request-block">
          <p className="result-label">Patient statement</p>
          <p>{request.transcript}</p>
        </div>
        <div className="request-block">
          <p className="result-label">English relay</p>
          <p>{request.translatedText}</p>
        </div>
      </div>

      <div className="request-grid">
        <div className="request-block">
          <p className="result-label">Summary</p>
          <p>{request.summary}</p>
        </div>
        <div className="request-block">
          <p className="result-label">Recommended action</p>
          <p>{request.recommendedAction}</p>
        </div>
      </div>

      <div className="request-grid">
        <div className="request-block">
          <p className="result-label">Mental health</p>
          <p>{request.mentalHealthRisk}</p>
        </div>
        <div className="request-block">
          <p className="result-label">AI provider</p>
          <p>
            {request.aiProvider}
            {request.aiError ? ` · fallback: ${request.aiError}` : ''}
          </p>
        </div>
      </div>

      <div className="request-block">
        <p className="result-label">Vitals snapshot</p>
        <div className="vitals-list">
          <span className="vital-pill">Heart rate: {request.vitals.heartRate} bpm</span>
          <span className="vital-pill">Oxygen: {request.vitals.oxygen}%</span>
          <span className="vital-pill">Blood pressure: {request.vitals.bloodPressure}</span>
          <span className="vital-pill">Temperature: {request.vitals.temperatureC} C</span>
        </div>
      </div>

      <div className="request-block">
        <p className="result-label">Safety signals</p>
        <div className="flag-row">
          {flags.length > 0 ? (
            flags.map((flag) => (
              <span key={flag} className="inline-pill">
                {flag.replaceAll('_', ' ')}
              </span>
            ))
          ) : (
            <span className="tiny-muted">No major safety flags detected.</span>
          )}
        </div>
      </div>

      <details className="audit-log">
        <summary>Audit log</summary>
        <ul>
          {request.auditLog.map((event) => (
            <li key={`${event.at}-${event.type}-${event.note}`}>
              {formatTime(event.at)} · {event.type} · {event.note}
            </li>
          ))}
        </ul>
      </details>
    </article>
  );
}

export default function NurseDashboard() {
  const [requests, setRequests] = useState([]);
  const [stats, setStats] = useState({
    total: 0,
    critical: 0,
    mentalHealthHighRisk: 0
  });
  const [assignedTo, setAssignedTo] = useState('Nurse Jordan');
  const [error, setError] = useState('');

  async function loadQueue() {
    const response = await fetch('/api/requests', { cache: 'no-store' });

    if (!response.ok) {
      throw new Error('Failed to load request queue');
    }

    return response.json();
  }

  useEffect(() => {
    let cancelled = false;

    async function refresh() {
      try {
        const data = await loadQueue();

        if (!cancelled) {
          setRequests(data.requests || []);
          setStats(data.stats || { total: 0, critical: 0, mentalHealthHighRisk: 0 });
          setError('');
        }
      } catch (nextError) {
        if (!cancelled) {
          setError(nextError.message);
        }
      }
    }

    refresh();
    const timer = window.setInterval(refresh, 3000);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, []);

  async function handleStatusChange(requestId, status, nextAssignedTo) {
    const response = await fetch(`/api/requests/${requestId}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        status,
        assignedTo: nextAssignedTo
      })
    });

    if (!response.ok) {
      const payload = await response.json().catch(() => ({ error: 'Unable to update request' }));
      setError(payload.error || 'Unable to update request');
      return;
    }

    try {
      const data = await loadQueue();
      setRequests(data.requests || []);
      setStats(data.stats || { total: 0, critical: 0, mentalHealthHighRisk: 0 });
      setError('');
    } catch (nextError) {
      setError(nextError.message);
    }
  }

  const openCount = requests.filter((request) => ['new', 'acknowledged', 'in_progress'].includes(request.status)).length;

  return (
    <div className="shell">
      <header className="hero dashboard-hero">
        <div>
          <p className="eyebrow">NORA Dashboard</p>
          <h1>Prioritized patient request queue</h1>
          <p className="hero-copy">
            Emergency requests are surfaced immediately. AI adds translation, summary, and mental-health flags without
            replacing nurse judgment.
          </p>
        </div>
        <Link className="ghost-link" href="/">
          Back to bedside app
        </Link>
      </header>

      <section className="stats-grid">
        <article className="stat-card">
          <p className="stat-label">Total requests</p>
          <p className="stat-value">{stats.total || 0}</p>
        </article>

        <article className="stat-card alert">
          <p className="stat-label">Critical</p>
          <p className="stat-value">{stats.critical || 0}</p>
        </article>

        <article className="stat-card">
          <p className="stat-label">Awaiting nurse</p>
          <p className="stat-value">{openCount}</p>
        </article>

        <article className="stat-card">
          <p className="stat-label">High mental health risk</p>
          <p className="stat-value">{stats.mentalHealthHighRisk || 0}</p>
        </article>
      </section>

      <section className="card dashboard-panel">
        <div className="section-heading dashboard-toolbar">
          <div>
            <p className="eyebrow">Live Queue</p>
            <h2>Patient requests</h2>
          </div>

          <label className="field compact">
            <span>Assign updates as</span>
            <input value={assignedTo} onChange={(event) => setAssignedTo(event.target.value)} />
          </label>
        </div>

        {error ? <p className="error-text">{error}</p> : null}

        {requests.length === 0 ? (
          <div className="status-empty">
            <p>No requests yet.</p>
            <p className="muted">Submit a request from the patient interface to see triage cards appear here.</p>
          </div>
        ) : (
          <div className="request-list">
            {requests.map((request) => (
              <RequestCard
                key={request.id}
                request={request}
                assignedTo={assignedTo}
                onStatusChange={handleStatusChange}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
