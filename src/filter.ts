import {
  FilterError,
  describeTopicSlot,
  normalizeAddress,
  parseTopicArg,
  toTopicSlot,
} from "./topics.ts";
import type { TopicSlot } from "./topics.ts";

export interface BlockWindow {
  from: number;
  to: number;
}

export interface LogFilter {
  fromBlock: string;
  toBlock: string;
  address?: string;
  topics?: TopicSlot[];
}

export interface BuildOptions {
  range: string;
  topics?: string[];
  address?: string;
  chunk?: number;
}

export const DEFAULT_CHUNK = 1000;
export const MAX_CHUNK = 10000;

export function parseBlockWindow(raw: string): BlockWindow {
  const value = raw.trim();
  if (value.length === 0) {
    throw new FilterError("bad_range", "block window is empty");
  }
  const parts = value.split("-");
  if (parts.length > 2) {
    throw new FilterError("bad_range", `block window must be START-END: ${raw}`);
  }
  const from = parseBlockNumber(parts[0], raw);
  const to = parts.length === 2 ? parseBlockNumber(parts[1], raw) : from;
  if (from > to) {
    throw new FilterError("bad_range", `window start ${from} is after end ${to}`);
  }
  return { from, to };
}

function parseBlockNumber(raw: string, context: string): number {
  const value = raw.trim();
  if (!/^[0-9]+$/.test(value)) {
    throw new FilterError("bad_range", `block numbers must be decimal: ${context}`);
  }
  const parsed = Number.parseInt(value, 10);
  if (!Number.isSafeInteger(parsed) || parsed < 0) {
    throw new FilterError("bad_range", `block number is out of range: ${context}`);
  }
  return parsed;
}

export function toQuantity(value: number): string {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new FilterError("bad_range", `cannot encode block number ${value}`);
  }
  return `0x${value.toString(16)}`;
}

export function chunkWindow(window: BlockWindow, size: number): BlockWindow[] {
  if (!Number.isInteger(size) || size < 1) {
    throw new FilterError("bad_chunk", "chunk size must be a positive integer");
  }
  const step = Math.min(size, MAX_CHUNK);
  const chunks: BlockWindow[] = [];
  let cursor = window.from;
  while (cursor <= window.to) {
    const end = Math.min(cursor + step - 1, window.to);
    chunks.push({ from: cursor, to: end });
    cursor = end + 1;
  }
  return chunks;
}

export function buildFilters(options: BuildOptions): LogFilter[] {
  const window = parseBlockWindow(options.range);
  const slots = (options.topics ?? []).map((raw) => toTopicSlot(parseTopicArg(raw)));
  const address = options.address === undefined ? undefined : normalizeAddress(options.address);
  return chunkWindow(window, options.chunk ?? DEFAULT_CHUNK).map((chunk) => {
    const filter: LogFilter = {
      fromBlock: toQuantity(chunk.from),
      toBlock: toQuantity(chunk.to),
    };
    if (address !== undefined) {
      filter.address = address;
    }
    if (slots.length > 0) {
      filter.topics = slots;
    }
    return filter;
  });
}

export function toRpcParams(filter: LogFilter): Record<string, unknown> {
  const params: Record<string, unknown> = {
    fromBlock: filter.fromBlock,
    toBlock: filter.toBlock,
  };
  if (filter.address !== undefined) {
    params.address = filter.address;
  }
  if (filter.topics !== undefined) {
    params.topics = filter.topics;
  }
  return params;
}

export function summarize(filters: LogFilter[]): string {
  return filters
    .map((filter, index) => {
      const slots = (filter.topics ?? []).map(describeTopicSlot).join(" ");
      const address = filter.address ?? "any address";
      const tail = slots.length > 0 ? ` ${slots}` : "";
      return `${index + 1}. ${filter.fromBlock}..${filter.toBlock} ${address}${tail}`;
    })
    .join("\n");
}
