import type {
  MessageCatalogEntry,
  ResponseClass,
  ResponseClassCatalogEntry,
  SupportedLocale,
  TemplateKey,
} from "./types.js";

export const MESSAGE_CATALOG_VERSION = "nora-message-catalog@0.1.0";
export const RESPONSE_CLASS_CATALOG_VERSION =
  "nora-response-class-catalog@0.1.0";

export const supportedLocales: SupportedLocale[] = ["en-AU"];

export const responseClasses: ResponseClass[] = [
  "REQUEST_RECEIVED",
  "NURSE_NOTIFIED",
  "REQUEST_CONFIRMED",
  "STAFF_ON_THE_WAY",
  "REQUEST_IN_PROGRESS",
  "REQUEST_COMPLETED",
  "INTERPRETER_REQUESTED",
  "EMERGENCY_ESCALATED",
  "DEGRADED_MODE",
  "REDIRECT_TO_STAFF",
  "REQUEST_NOT_UNDERSTOOD",
  "UNSUPPORTED_REQUEST",
];

export const templateKeys: TemplateKey[] = [
  "request.received.default",
  "request.nurse_notified.default",
  "request.confirmed.default",
  "request.staff_on_the_way.default",
  "request.in_progress.default",
  "request.completed.default",
  "request.interpreter_requested.default",
  "emergency.escalated.default",
  "system.degraded.default",
  "system.degraded.buffering",
  "redirect.staff.default",
  "request.not_understood.default",
  "request.unsupported.default",
];

export const defaultTemplateKeyByResponseClass: Record<ResponseClass, TemplateKey> = {
  REQUEST_RECEIVED: "request.received.default",
  NURSE_NOTIFIED: "request.nurse_notified.default",
  REQUEST_CONFIRMED: "request.confirmed.default",
  STAFF_ON_THE_WAY: "request.staff_on_the_way.default",
  REQUEST_IN_PROGRESS: "request.in_progress.default",
  REQUEST_COMPLETED: "request.completed.default",
  INTERPRETER_REQUESTED: "request.interpreter_requested.default",
  EMERGENCY_ESCALATED: "emergency.escalated.default",
  DEGRADED_MODE: "system.degraded.default",
  REDIRECT_TO_STAFF: "redirect.staff.default",
  REQUEST_NOT_UNDERSTOOD: "request.not_understood.default",
  UNSUPPORTED_REQUEST: "request.unsupported.default",
};

export const requiredResponseClasses: ResponseClass[] = [
  "REQUEST_RECEIVED",
  "NURSE_NOTIFIED",
  "EMERGENCY_ESCALATED",
  "DEGRADED_MODE",
  "REDIRECT_TO_STAFF",
  "REQUEST_NOT_UNDERSTOOD",
  "UNSUPPORTED_REQUEST",
];

export const responseClassCatalog: ResponseClassCatalogEntry[] = [
  {
    responseClass: "REQUEST_RECEIVED",
    defaultTemplateKey: "request.received.default",
    description: "Initial acknowledgement that a bounded bedside request was captured.",
    required: true,
  },
  {
    responseClass: "NURSE_NOTIFIED",
    defaultTemplateKey: "request.nurse_notified.default",
    description:
      "Safe acknowledgement that the request remains staff-visible and has been routed to nursing workflow.",
    required: true,
  },
  {
    responseClass: "REQUEST_CONFIRMED",
    defaultTemplateKey: "request.confirmed.default",
    description: "Operational status update used after staff confirm the request.",
    required: false,
  },
  {
    responseClass: "STAFF_ON_THE_WAY",
    defaultTemplateKey: "request.staff_on_the_way.default",
    description: "Operational status update used when staff have been dispatched.",
    required: false,
  },
  {
    responseClass: "REQUEST_IN_PROGRESS",
    defaultTemplateKey: "request.in_progress.default",
    description: "Operational status update used while work is still underway.",
    required: false,
  },
  {
    responseClass: "REQUEST_COMPLETED",
    defaultTemplateKey: "request.completed.default",
    description: "Operational completion update after staff finish the request.",
    required: false,
  },
  {
    responseClass: "INTERPRETER_REQUESTED",
    defaultTemplateKey: "request.interpreter_requested.default",
    description: "Approved acknowledgement for translation or interpreter routing.",
    required: false,
  },
  {
    responseClass: "EMERGENCY_ESCALATED",
    defaultTemplateKey: "emergency.escalated.default",
    description: "Safety-locked emergency escalation announcement.",
    required: true,
  },
  {
    responseClass: "DEGRADED_MODE",
    defaultTemplateKey: "system.degraded.default",
    description: "Safety-locked degraded-mode announcement when runtime or network conditions are limited.",
    required: true,
  },
  {
    responseClass: "REDIRECT_TO_STAFF",
    defaultTemplateKey: "redirect.staff.default",
    description:
      "Safety-locked redirect used when NORA must not answer diagnosis, prognosis, or similar clinical questions.",
    required: true,
  },
  {
    responseClass: "REQUEST_NOT_UNDERSTOOD",
    defaultTemplateKey: "request.not_understood.default",
    description:
      "Safety-locked fallback for unclear or incomplete bedside input without inventing freeform bedside copy.",
    required: true,
  },
  {
    responseClass: "UNSUPPORTED_REQUEST",
    defaultTemplateKey: "request.unsupported.default",
    description:
      "Safety-locked fallback for requests outside the supported bedside operational boundary.",
    required: true,
  },
];

export const messageCatalog: Record<
  SupportedLocale,
  Record<TemplateKey, MessageCatalogEntry>
> = {
  "en-AU": {
    "request.received.default": {
      locale: "en-AU",
      responseClass: "REQUEST_RECEIVED",
      templateKey: "request.received.default",
      displayText: "Request received.",
      speechText: "Request received.",
    },
    "request.nurse_notified.default": {
      locale: "en-AU",
      responseClass: "NURSE_NOTIFIED",
      templateKey: "request.nurse_notified.default",
      displayText: "Request received. Nurse notified.",
      speechText: "Request received. Nurse notified.",
    },
    "request.confirmed.default": {
      locale: "en-AU",
      responseClass: "REQUEST_CONFIRMED",
      templateKey: "request.confirmed.default",
      displayText: "Your request has been confirmed.",
      speechText: "Your request has been confirmed.",
    },
    "request.staff_on_the_way.default": {
      locale: "en-AU",
      responseClass: "STAFF_ON_THE_WAY",
      templateKey: "request.staff_on_the_way.default",
      displayText: "A nurse is on the way.",
      speechText: "A nurse is on the way.",
    },
    "request.in_progress.default": {
      locale: "en-AU",
      responseClass: "REQUEST_IN_PROGRESS",
      templateKey: "request.in_progress.default",
      displayText: "Your request is still in progress.",
      speechText: "Your request is still in progress.",
    },
    "request.completed.default": {
      locale: "en-AU",
      responseClass: "REQUEST_COMPLETED",
      templateKey: "request.completed.default",
      displayText: "Your request has been completed.",
      speechText: "Your request has been completed.",
    },
    "request.interpreter_requested.default": {
      locale: "en-AU",
      responseClass: "INTERPRETER_REQUESTED",
      templateKey: "request.interpreter_requested.default",
      displayText: "Interpreter or translation support has been requested.",
      speechText: "Interpreter or translation support has been requested.",
    },
    "emergency.escalated.default": {
      locale: "en-AU",
      responseClass: "EMERGENCY_ESCALATED",
      templateKey: "emergency.escalated.default",
      displayText: "Emergency help is being requested now.",
      speechText: "Emergency help is being requested now.",
    },
    "system.degraded.default": {
      locale: "en-AU",
      responseClass: "DEGRADED_MODE",
      templateKey: "system.degraded.default",
      displayText:
        "NORA is having trouble reaching the full system, but staff are still being notified.",
      speechText:
        "NORA is having trouble reaching the full system, but staff are still being notified.",
    },
    "system.degraded.buffering": {
      locale: "en-AU",
      responseClass: "DEGRADED_MODE",
      templateKey: "system.degraded.buffering",
      displayText:
        "Connection is limited. Your request is being buffered safely and emergency actions still work.",
      speechText:
        "Connection is limited. Your request is being buffered safely and emergency actions still work.",
    },
    "redirect.staff.default": {
      locale: "en-AU",
      responseClass: "REDIRECT_TO_STAFF",
      templateKey: "redirect.staff.default",
      displayText: "I'm not able to answer that. A clinician should speak with you directly.",
      speechText: "I'm not able to answer that. A clinician should speak with you directly.",
    },
    "request.not_understood.default": {
      locale: "en-AU",
      responseClass: "REQUEST_NOT_UNDERSTOOD",
      templateKey: "request.not_understood.default",
      displayText: "I didn't understand that. Please repeat or use the call button.",
      speechText: "I didn't understand that. Please repeat or use the call button.",
    },
    "request.unsupported.default": {
      locale: "en-AU",
      responseClass: "UNSUPPORTED_REQUEST",
      templateKey: "request.unsupported.default",
      displayText: "I'm not able to handle that directly. A staff member should assist.",
      speechText: "I'm not able to handle that directly. A staff member should assist.",
    },
  },
};

export function isResponseClass(value: string): value is ResponseClass {
  return responseClasses.includes(value as ResponseClass);
}

export function isTemplateKey(value: string): value is TemplateKey {
  return templateKeys.includes(value as TemplateKey);
}

export function getDefaultTemplateKey(
  responseClass: ResponseClass,
): TemplateKey {
  return defaultTemplateKeyByResponseClass[responseClass];
}

export function getMessageCatalogEntry(options: {
  templateKey: TemplateKey;
  locale?: string | null | undefined;
}): MessageCatalogEntry {
  const locale = options.locale === "en-AU" ? options.locale : "en-AU";
  return messageCatalog[locale][options.templateKey];
}

export function resolveMessageTemplate(options: {
  responseClass: ResponseClass;
  templateKey?: TemplateKey | null | undefined;
  locale?: string | null | undefined;
}): MessageCatalogEntry {
  const templateKey =
    options.templateKey &&
    isTemplateKey(options.templateKey) &&
    getMessageCatalogEntry({
      templateKey: options.templateKey,
      locale: options.locale,
    }).responseClass === options.responseClass
      ? options.templateKey
      : getDefaultTemplateKey(options.responseClass);

  return getMessageCatalogEntry({
    templateKey,
    locale: options.locale,
  });
}

export function listMessageCatalogEntries(options?: {
  locale?: SupportedLocale;
}): MessageCatalogEntry[] {
  const locales = options?.locale ? [options.locale] : supportedLocales;

  return locales.flatMap((locale) => Object.values(messageCatalog[locale]));
}
