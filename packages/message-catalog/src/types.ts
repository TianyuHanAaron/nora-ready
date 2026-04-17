export type SupportedLocale = "en-AU";

export type ResponseClass =
  | "REQUEST_RECEIVED"
  | "NURSE_NOTIFIED"
  | "REQUEST_CONFIRMED"
  | "STAFF_ON_THE_WAY"
  | "REQUEST_IN_PROGRESS"
  | "REQUEST_COMPLETED"
  | "INTERPRETER_REQUESTED"
  | "EMERGENCY_ESCALATED"
  | "DEGRADED_MODE"
  | "REDIRECT_TO_STAFF"
  | "REQUEST_NOT_UNDERSTOOD"
  | "UNSUPPORTED_REQUEST";

export type TemplateKey =
  | "request.received.default"
  | "request.nurse_notified.default"
  | "request.confirmed.default"
  | "request.staff_on_the_way.default"
  | "request.in_progress.default"
  | "request.completed.default"
  | "request.interpreter_requested.default"
  | "emergency.escalated.default"
  | "system.degraded.default"
  | "system.degraded.buffering"
  | "redirect.staff.default"
  | "request.not_understood.default"
  | "request.unsupported.default";

export type MessageCatalogEntry = {
  locale: SupportedLocale;
  responseClass: ResponseClass;
  templateKey: TemplateKey;
  displayText: string;
  speechText?: string;
};

export type ResponseClassCatalogEntry = {
  responseClass: ResponseClass;
  defaultTemplateKey: TemplateKey;
  description: string;
  required: boolean;
};
