import type { BufferedEnvelope, BufferedEventStore } from "./types.js";

export class InMemoryBufferedEventStore implements BufferedEventStore {
  readonly #items = new Map<string, BufferedEnvelope>();

  async add(envelope: BufferedEnvelope): Promise<void> {
    this.#items.set(envelope.event.eventId, envelope);
  }

  async remove(eventId: string): Promise<void> {
    this.#items.delete(eventId);
  }

  async list(): Promise<BufferedEnvelope[]> {
    return [...this.#items.values()].sort((left, right) =>
      left.firstBufferedAt.localeCompare(right.firstBufferedAt),
    );
  }

  async update(envelope: BufferedEnvelope): Promise<void> {
    this.#items.set(envelope.event.eventId, envelope);
  }
}
