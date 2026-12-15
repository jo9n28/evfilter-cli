import test from "node:test";
import assert from "node:assert/strict";

import {
  buildFilters,
  chunkWindow,
  parseBlockWindow,
  summarize,
  toQuantity,
  toRpcParams,
} from "../src/filter.ts";
import {
  FilterError,
  normalizeAddress,
  normalizeTopic,
  parseTopicArg,
  toTopicSlot,
} from "../src/topics.ts";
import { parseArgs } from "../src/cli.ts";

const TOPIC_A = "0x" + "aa".repeat(32);
const TOPIC_B = "0x" + "bb".repeat(32);
const ADDRESS = "0x" + "11".repeat(20);

test("parses a decimal block window", () => {
  assert.deepEqual(parseBlockWindow("18000000-18001000"), { from: 18000000, to: 18001000 });
});

test("treats a single block as a one block window", () => {
  assert.deepEqual(parseBlockWindow("42"), { from: 42, to: 42 });
});

test("rejects a reversed window", () => {
  assert.throws(
    () => parseBlockWindow("20-10"),
    (error: unknown) => error instanceof FilterError && error.code === "bad_range",
  );
});

test("chunks a window into inclusive spans", () => {
  assert.deepEqual(chunkWindow({ from: 10, to: 14 }, 2), [
    { from: 10, to: 11 },
    { from: 12, to: 13 },
    { from: 14, to: 14 },
  ]);
});

test("caps oversized chunks", () => {
  assert.equal(chunkWindow({ from: 0, to: 20000 }, 50000).length, 3);
});

test("formats hex quantities", () => {
  assert.equal(toQuantity(0), "0x0");
  assert.equal(toQuantity(18000000), "0x112a880");
});

test("normalizes topics and addresses", () => {
  assert.equal(normalizeTopic("0x" + "AA".repeat(32)), TOPIC_A);
  assert.equal(normalizeAddress("0x" + "11".repeat(20).toUpperCase()), ADDRESS);
});

test("rejects a short topic", () => {
  assert.throws(() => normalizeTopic("0xdd"), (error: unknown) => error instanceof FilterError);
});

test("rejects a short address", () => {
  assert.throws(
    () => normalizeAddress("0x1122"),
    (error: unknown) => error instanceof FilterError && error.code === "bad_address",
  );
});

test("sorts and dedupes topic lists", () => {
  assert.deepEqual(parseTopicArg(`${TOPIC_B},${TOPIC_A},${TOPIC_B}`), [TOPIC_A, TOPIC_B]);
  assert.equal(toTopicSlot([TOPIC_A]), TOPIC_A);
  assert.equal(toTopicSlot([]), null);
});

test("keeps an OR list in one topic slot", () => {
  const filters = buildFilters({ range: "7", topics: [`${TOPIC_B},${TOPIC_A}`] });
  assert.deepEqual(filters[0].topics, [[TOPIC_A, TOPIC_B]]);
  assert.equal(filters[0].address, undefined);
});

test("builds one filter per chunk", () => {
  const filters = buildFilters({ range: "100-103", topics: [TOPIC_A], address: ADDRESS, chunk: 2 });
  assert.equal(filters.length, 2);
  assert.deepEqual(filters[0], {
    fromBlock: "0x64",
    toBlock: "0x65",
    address: ADDRESS,
    topics: [TOPIC_A],
  });
  assert.deepEqual(toRpcParams(filters[1]), {
    fromBlock: "0x66",
    toBlock: "0x67",
    address: ADDRESS,
    topics: [TOPIC_A],
  });
});

test("summarizes filters", () => {
  const filters = buildFilters({ range: "100-101", chunk: 1 });
  assert.equal(summarize(filters), "1. 0x64..0x64 any address\n2. 0x65..0x65 any address");
});

test("parses cli options", () => {
  const options = parseArgs([
    "18000000-18001000",
    "--topic",
    TOPIC_A,
    "--topic",
    TOPIC_B,
    "--chunk",
    "250",
    "--json",
  ]);
  assert.equal(options.range, "18000000-18001000");
  assert.deepEqual(options.topics, [TOPIC_A, TOPIC_B]);
  assert.equal(options.chunk, 250);
  assert.equal(options.json, true);
});

test("requires a block window", () => {
  assert.throws(() => parseArgs(["--json"]), (error: unknown) => error instanceof FilterError);
});

test("rejects unknown flags", () => {
  assert.throws(
    () => parseArgs(["100-200", "--verbose"]),
    (error: unknown) => error instanceof FilterError && error.code === "bad_flag",
  );
});
