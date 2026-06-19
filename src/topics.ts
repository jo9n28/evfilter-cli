// Topic and address helpers for eth_getLogs filters.

const TOPIC_PATTERN = /^0x[0-9a-fA-F]{64}$/;
const ADDRESS_PATTERN = /^0x[0-9a-fA-F]{40}$/;

export class FilterError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = "FilterError";
    this.code = code;
  }
}

export type TopicSlot = string | string[] | null;

export function normalizeTopic(raw: string): string {
  const value = raw.trim();
  if (!TOPIC_PATTERN.test(value)) {
    throw new FilterError("bad_topic", `topic must be a 32 byte hex string: ${raw}`);
  }
  return value.toLowerCase();
}

export function normalizeAddress(raw: string): string {
  const value = raw.trim();
  if (!ADDRESS_PATTERN.test(value)) {
    throw new FilterError("bad_address", `address must be a 20 byte hex string: ${raw}`);
  }
  return value.toLowerCase();
}

export function parseTopicArg(raw: string): string[] {
  const parts = raw
    .split(",")
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
  if (parts.length === 0) {
    throw new FilterError("bad_topic", "topic argument is empty");
  }
  const unique = new Set(parts.map(normalizeTopic));
  return [...unique].sort();
}

export function toTopicSlot(values: string[]): TopicSlot {
  if (values.length === 0) {
    return null;
  }
  if (values.length === 1) {
    return values[0];
  }
  return [...values].sort();
}

export function describeTopicSlot(slot: TopicSlot): string {
  if (slot === null) {
    return "any";
  }
  if (Array.isArray(slot)) {
    return slot.join("|");
  }
  return slot;
}

export function padTopicSlots(slots: TopicSlot[], width: number): TopicSlot[] {
  const padded = slots.slice(0, width);
  while (padded.length < width) {
    padded.push(null);
  }
  return padded;
}
