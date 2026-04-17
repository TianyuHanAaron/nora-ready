export {
  MESSAGE_CATALOG_VERSION,
  RESPONSE_CLASS_CATALOG_VERSION,
  defaultTemplateKeyByResponseClass,
  getDefaultTemplateKey,
  getMessageCatalogEntry,
  isResponseClass,
  isTemplateKey,
  listMessageCatalogEntries,
  messageCatalog,
  requiredResponseClasses,
  resolveMessageTemplate,
  responseClassCatalog,
  responseClasses,
  supportedLocales,
  templateKeys,
} from "./catalog.js";

export type {
  MessageCatalogEntry,
  ResponseClass,
  ResponseClassCatalogEntry,
  SupportedLocale,
  TemplateKey,
} from "./types.js";
