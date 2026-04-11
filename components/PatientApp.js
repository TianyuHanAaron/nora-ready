'use client';

import { useEffect, useRef, useState } from 'react';

const DEFAULT_FORM = {
  patientName: 'Alex Carter',
  roomNumber: 'Ward 3B - 12',
  preferredLanguage: 'English',
  transcript: ''
};

const LANGUAGE_MAP = {
  arabic: 'ar-SA',
  chinese: 'zh-CN',
  english: 'en-AU',
  french: 'fr-FR',
  hindi: 'hi-IN',
  japanese: 'ja-JP',
  korean: 'ko-KR',
  mandarin: 'zh-CN',
  spanish: 'es-ES'
};

async function fetchRequest(requestId) {
  const response = await fetch(`/api/requests/${requestId}`, { cache: 'no-store' });

  if (!response.ok) {
    throw new Error('Failed to fetch request');
  }

  const data = await response.json();
  return data.request;
}

function speak(text) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window) || !text) {
    return;
  }

  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.rate = 1;
  window.speechSynthesis.speak(utterance);
}

function resolveRecognitionLanguage(preferredLanguage) {
  const normalized = preferredLanguage.trim().toLowerCase();

  if (LANGUAGE_MAP[normalized]) {
    return LANGUAGE_MAP[normalized];
  }

  if (/^[a-z]{2}(-[A-Z]{2})?$/.test(preferredLanguage.trim())) {
    return preferredLanguage.trim();
  }

  return 'en-AU';
}

export default function PatientApp() {
  const [form, setForm] = useState(DEFAULT_FORM);
  const [mode, setMode] = useState('general');
  const [currentRequest, setCurrentRequest] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [voiceSupported, setVoiceSupported] = useState(true);
  const [listening, setListening] = useState(false);
  const [activeHoldMode, setActiveHoldMode] = useState(null);
  const [showBedsideDetails, setShowBedsideDetails] = useState(false);
  const [statusError, setStatusError] = useState('');
  const [aiModeLabel, setAiModeLabel] = useState('Demo mode');

  const recognitionRef = useRef(null);
  const formRef = useRef(DEFAULT_FORM);
  const transcriptRef = useRef('');
  const pendingModeRef = useRef('general');
  const shouldAutoSubmitRef = useRef(false);

  useEffect(() => {
    formRef.current = form;
  }, [form]);

  useEffect(() => {
    let cancelled = false;

    async function loadHealth() {
      try {
        const response = await fetch('/api/health', { cache: 'no-store' });
        const data = await response.json();

        if (!cancelled) {
          setAiModeLabel(data.aiConfigured ? 'AI provider connected' : 'Offline demo mode');
        }
      } catch (error) {
        if (!cancelled) {
          setAiModeLabel('Offline demo mode');
        }
      }
    }

    loadHealth();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setVoiceSupported(false);
      return undefined;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = 'en-AU';
    recognition.continuous = true;
    recognition.interimResults = true;

    recognition.addEventListener('result', (event) => {
      const nextTranscript = Array.from(event.results)
        .map((result) => result[0]?.transcript || '')
        .join(' ')
        .trim();

      if (nextTranscript) {
        transcriptRef.current = nextTranscript;
        setForm((current) => ({
          ...current,
          transcript: nextTranscript
        }));
      }
    });

    recognition.addEventListener('end', () => {
      setListening(false);
      setActiveHoldMode(null);

      if (!shouldAutoSubmitRef.current) {
        return;
      }

      shouldAutoSubmitRef.current = false;
      const capturedTranscript = transcriptRef.current.trim();

      if (!capturedTranscript) {
        setStatusError('No speech was detected. Press and hold one of the buttons and speak while holding it.');
        return;
      }

      void submitRequest({
        transcriptOverride: capturedTranscript,
        modeOverride: pendingModeRef.current
      });
    });

    recognition.addEventListener('error', (event) => {
      setListening(false);
      setActiveHoldMode(null);
      shouldAutoSubmitRef.current = false;
      setStatusError(`Voice capture failed: ${event.error}. Please try again.`);
    });

    recognitionRef.current = recognition;

    return () => {
      shouldAutoSubmitRef.current = false;
      recognition.stop();
      recognitionRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!currentRequest?.id) {
      return undefined;
    }

    const timer = window.setInterval(async () => {
      try {
        const latest = await fetchRequest(currentRequest.id);
        setCurrentRequest(latest);
      } catch (error) {
        window.clearInterval(timer);
      }
    }, 2500);

    return () => {
      window.clearInterval(timer);
    };
  }, [currentRequest?.id]);

  function updateField(field, value) {
    if (field === 'transcript') {
      transcriptRef.current = value;
    }

    setForm((current) => ({
      ...current,
      [field]: value
    }));
  }

  async function submitRequest({ transcriptOverride, modeOverride }) {
    const currentForm = formRef.current;
    const transcript = (transcriptOverride ?? currentForm.transcript).trim();

    if (!transcript) {
      return;
    }

    setIsSubmitting(true);
    setStatusError('');

    try {
      const response = await fetch('/api/requests', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          ...currentForm,
          transcript,
          mode: modeOverride ?? mode
        })
      });

      if (!response.ok) {
        throw new Error('Unable to send request');
      }

      const data = await response.json();
      setCurrentRequest(data.request);
      speak(data.acknowledgement);
    } catch (error) {
      setStatusError(error.message);
    } finally {
      setIsSubmitting(false);
    }
  }

  function startHoldToTalk(nextMode) {
    if (!recognitionRef.current || isSubmitting || listening) {
      return;
    }

    const recognitionLanguage = resolveRecognitionLanguage(form.preferredLanguage);

    try {
      pendingModeRef.current = nextMode;
      shouldAutoSubmitRef.current = true;
      transcriptRef.current = '';
      setMode(nextMode);
      setActiveHoldMode(nextMode);
      setStatusError('');
      setForm((current) => ({
        ...current,
        transcript: ''
      }));
      recognitionRef.current.lang = recognitionLanguage;
      setListening(true);
      recognitionRef.current.start();
    } catch (error) {
      shouldAutoSubmitRef.current = false;
      setListening(false);
      setActiveHoldMode(null);
      setStatusError('Microphone could not start. Please allow microphone access and try again.');
    }
  }

  function stopHoldToTalk(nextMode) {
    if (!recognitionRef.current || !listening || activeHoldMode !== nextMode) {
      return;
    }

    recognitionRef.current.stop();
  }

  async function handleFallbackSubmit(nextMode) {
    pendingModeRef.current = nextMode;
    await submitRequest({
      transcriptOverride: form.transcript,
      modeOverride: nextMode
    });
  }

  const vitals = currentRequest?.vitals;
  const dangerSignalActive = currentRequest?.mentalHealthRisk === 'high' || currentRequest?.mentalHealthRisk === 'monitor';
  const dangerSignalLevel = currentRequest?.mentalHealthRisk === 'high' ? 'high' : 'monitor';
  const vitalEntries = vitals
    ? [
        ['Heart rate', `${vitals.heartRate} bpm`],
        ['Oxygen', `${vitals.oxygen}%`],
        ['Blood pressure', vitals.bloodPressure],
        ['Temperature', `${vitals.temperatureC} C`]
      ]
    : [];

  useEffect(() => {
    if (typeof document === 'undefined') {
      return undefined;
    }

    document.body.classList.remove('patient-danger-monitor', 'patient-danger-high');

    if (dangerSignalActive) {
      document.body.classList.add(dangerSignalLevel === 'high' ? 'patient-danger-high' : 'patient-danger-monitor');
    }

    return () => {
      document.body.classList.remove('patient-danger-monitor', 'patient-danger-high');
    };
  }, [dangerSignalActive, dangerSignalLevel]);

  return (
    <div
      className={`shell patient-shell ${dangerSignalActive ? `danger-mode danger-${dangerSignalLevel}` : ''}`}
    >
      <main className="patient-kiosk">
        <section className="kiosk-intro">
          <div className="kiosk-topbar">
            <p className="eyebrow">NORA Bedside</p>
            <span className="demo-chip">{aiModeLabel}</span>
          </div>

          <h1>I need help</h1>
          <p className="hero-copy">
            Press and hold the button that matches the situation. Speak while holding it. Release to send.
          </p>

          <div className="bedside-strip">
            <div className="bedside-meta">
              <span className="meta-chip">Room {form.roomNumber}</span>
              <span className="meta-chip">{form.preferredLanguage}</span>
              <span className="meta-chip">Monitoring connected</span>
            </div>

            <button
              className="ghost-inline"
              type="button"
              onClick={() => setShowBedsideDetails((current) => !current)}
            >
              {showBedsideDetails ? 'Hide bedside details' : 'Edit bedside details'}
            </button>
          </div>

          {dangerSignalActive ? (
            <div className="danger-banner" role="alert" aria-live="assertive">
              <p className="danger-banner-label">Danger Signal Detected</p>
              <p className="danger-banner-copy">
                {currentRequest?.mentalHealthRisk === 'high'
                  ? 'NORA detected a high-risk mental health signal. The interface switched to alert mode.'
                  : 'NORA detected a mental health danger signal and switched the bedside interface to alert mode.'}
              </p>
            </div>
          ) : null}

          {showBedsideDetails ? (
            <div className="context-drawer">
              <div className="section-subheading">
                <div>
                  <p className="result-label">Bedside Context</p>
                  <p className="muted">These details stay in the background so the main screen remains simple.</p>
                </div>
              </div>

              <div className="grid two-up">
                <label className="field">
                  <span>Patient name</span>
                  <input
                    name="patientName"
                    type="text"
                    placeholder="Alex Carter"
                    value={form.patientName}
                    onChange={(event) => updateField('patientName', event.target.value)}
                  />
                </label>

                <label className="field">
                  <span>Room number</span>
                  <input
                    name="roomNumber"
                    type="text"
                    placeholder="Ward 3B - 12"
                    value={form.roomNumber}
                    onChange={(event) => updateField('roomNumber', event.target.value)}
                  />
                </label>
              </div>

              <div className="grid two-up">
                <label className="field">
                  <span>Preferred language</span>
                  <input
                    name="preferredLanguage"
                    type="text"
                    placeholder="English"
                    value={form.preferredLanguage}
                    onChange={(event) => updateField('preferredLanguage', event.target.value)}
                  />
                </label>

                <div className="monitor-card compact-monitor">
                  <p className="monitor-label">Monitoring</p>
                  <p className="monitor-value">Connected</p>
                  <p className="muted">NORA still sends a simulated vitals snapshot with every request.</p>
                </div>
              </div>
            </div>
          ) : null}
        </section>

        <section className="card patient-panel patient-kiosk-panel">

          <div className="request-form">
            <div className="call-panel">
              <div className="call-panel-copy">
                <p className="result-label">Hold To Speak</p>
                <h3>Only two choices</h3>
                <p className="muted">
                  Press and hold the button that matches the situation. Release to send the audio request. Emergency
                  sends an urgent nurse alert first, then relays the patient message.
                </p>
              </div>

              <div className="call-button-grid" role="group" aria-label="Press and hold call buttons">
                <button
                  className={`hold-button general ${activeHoldMode === 'general' ? 'recording' : ''}`}
                  type="button"
                  onPointerDown={() => startHoldToTalk('general')}
                  onPointerUp={() => stopHoldToTalk('general')}
                  onPointerLeave={() => stopHoldToTalk('general')}
                  onPointerCancel={() => stopHoldToTalk('general')}
                  disabled={!voiceSupported || isSubmitting}
                >
                  <span className="hold-button-label">General</span>
                  <span className="hold-button-copy">
                    Hold to ask for routine help, hospital information, translation, or emotional support.
                  </span>
                  <span className="hold-button-state">
                    {activeHoldMode === 'general' ? 'Listening now...' : 'Press and hold to speak'}
                  </span>
                </button>

                <button
                  className={`hold-button emergency ${activeHoldMode === 'emergency' ? 'recording' : ''}`}
                  type="button"
                  onPointerDown={() => startHoldToTalk('emergency')}
                  onPointerUp={() => stopHoldToTalk('emergency')}
                  onPointerLeave={() => stopHoldToTalk('emergency')}
                  onPointerCancel={() => stopHoldToTalk('emergency')}
                  disabled={!voiceSupported || isSubmitting}
                >
                  <span className="hold-button-label">Emergency</span>
                  <span className="hold-button-copy">
                    Hold to report urgent symptoms or danger. NORA escalates the alert immediately.
                  </span>
                  <span className="hold-button-state">
                    {activeHoldMode === 'emergency' ? 'Emergency channel listening...' : 'Press and hold to speak'}
                  </span>
                </button>
              </div>
            </div>

            <div className="transcript-panel">
              <div className="section-subheading">
                <p className="result-label">Live Speech Capture</p>
                <span className={`pill ${listening ? '' : 'neutral'}`}>
                  {listening
                    ? `Listening in ${activeHoldMode === 'emergency' ? 'Emergency' : 'General'} mode`
                    : 'Waiting for button hold'}
                </span>
              </div>

              <div className="transcript-preview">
                {form.transcript || 'The patient’s spoken words will appear here while they hold the button.'}
              </div>
            </div>

            {!voiceSupported ? (
              <div className="fallback-panel">
                <p className="result-label">Fallback Text Input</p>
                <p className="muted">
                  This browser does not support live speech recognition, so you can type a request instead.
                </p>

                <label className="field">
                  <span>Patient message</span>
                  <textarea
                    name="transcript"
                    rows={5}
                    placeholder="Type the patient request here."
                    value={form.transcript}
                    onChange={(event) => updateField('transcript', event.target.value)}
                  />
                </label>

                <div className="toolbar">
                  <button
                    className="secondary-button"
                    type="button"
                    onClick={() => handleFallbackSubmit('general')}
                    disabled={isSubmitting}
                  >
                    Send general request
                  </button>

                  <button
                    className="primary-button"
                    type="button"
                    onClick={() => handleFallbackSubmit('emergency')}
                    disabled={isSubmitting}
                  >
                    Send emergency request
                  </button>
                </div>
              </div>
            ) : null}

            <div className="audio-guidance">
              <span className={`signal-dot ${listening ? 'live' : ''}`} />
              <p className="muted">
                {listening
                  ? 'Keep holding the button and speak naturally. NORA will send the request when you release it.'
                  : 'The patient interaction is now designed as a two-button hold-to-talk audio interface.'}
              </p>
            </div>

            <p className="disclaimer">
              NORA is an assistant for communication and triage. It is not a replacement for clinicians. Emergency
              alerts bypass AI processing.
            </p>
          </div>
        </section>

        <aside className="card result-panel patient-status-panel">
          <div className="status-header">
            <p className="eyebrow">Request Status</p>
            <h2>What happens next</h2>
          </div>

          {!currentRequest && !statusError ? (
            <div className="status-empty">
              <p>No request sent yet.</p>
              <p className="muted">
                Once you submit, NORA will confirm what was received and whether staff were notified immediately.
              </p>
            </div>
          ) : null}

          {statusError ? (
            <div className="status-card">
              <h3>Unable to send request</h3>
              <p className="status-message">Please try again. If this is urgent, contact staff directly.</p>
              <div className="result-block">
                <p className="result-label">Error</p>
                <p>{statusError}</p>
              </div>
            </div>
          ) : null}

          {currentRequest ? (
            <div className="status-card">
              <div className="status-badges">
                <span className="pill">{currentRequest.priority}</span>
                <span className="pill neutral">{currentRequest.mode === 'emergency' ? 'Emergency' : 'General'}</span>
                <span className="pill soft">{currentRequest.status.replaceAll('_', ' ')}</span>
              </div>

              <h3>{currentRequest.immediateAlert ? 'Help is on the way' : 'Request received'}</h3>
              <p className="status-message">{currentRequest.patientMessage}</p>

              <div className="result-block">
                <p className="result-label">AI summary</p>
                <p>{currentRequest.summary}</p>
              </div>

              <div className="result-block">
                <p className="result-label">English relay for nurses</p>
                <p>{currentRequest.translatedText}</p>
              </div>

              <div className="result-grid">
                <div className="mini-card">
                  <p className="result-label">Recommended action</p>
                  <p>{currentRequest.recommendedAction}</p>
                </div>

                <div className="mini-card">
                  <p className="result-label">Mental health risk</p>
                  <p>{currentRequest.mentalHealthRisk}</p>
                </div>
              </div>

              <div className="result-block">
                <p className="result-label">Latest vitals snapshot</p>
                <div className="vitals-list">
                  {vitalEntries.map(([label, value]) => (
                    <span key={label} className="vital-pill">
                      {label}: {value}
                    </span>
                  ))}

                  {vitals?.flags?.map((flag) => (
                    <span key={flag} className="vital-pill alert">
                      Flag: {flag.replaceAll('_', ' ')}
                    </span>
                  ))}
                </div>
              </div>

              <p className="muted small">
                {currentRequest.aiStatus === 'pending'
                  ? 'AI enrichment is running in the background.'
                  : `Processed by ${currentRequest.aiProvider}${
                      currentRequest.aiError ? ` with fallback note: ${currentRequest.aiError}` : ''
                    }.`}
              </p>
            </div>
          ) : null}
        </aside>
      </main>
    </div>
  );
}
