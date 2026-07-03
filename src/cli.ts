import { pathToFileURL } from "node:url";

import { buildFilters, summarize, toRpcParams } from "./filter.ts";
import { FilterError } from "./topics.ts";

export interface CliOptions {
  range: string;
  topics: string[];
  address?: string;
  chunk: number;
  json: boolean;
}

export const USAGE = [
  "usage: evfilter START-END [options]",
  "",
  "  --topic VALUE    topic filter, repeatable, comma separated for OR lists",
  "  --address VALUE  restrict the query to one contract address",
  "  --chunk N        blocks per request window (default 1000, max 10000)",
  "  --json           print eth_getLogs params objects instead of a summary",
  "  -h, --help       print this message",
].join("\n");

export function parseArgs(argv: string[]): CliOptions {
  const options: CliOptions = { range: "", topics: [], chunk: 1000, json: false };
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "--topic") {
      options.topics.push(requireValue(argv, index, arg));
      index += 1;
    } else if (arg === "--address") {
      options.address = requireValue(argv, index, arg);
      index += 1;
    } else if (arg === "--chunk") {
      options.chunk = Number.parseInt(requireValue(argv, index, arg), 10);
      index += 1;
    } else if (arg === "--json") {
      options.json = true;
    } else if (arg.startsWith("-")) {
      throw new FilterError("bad_flag", `unknown option: ${arg}`);
    } else if (options.range === "") {
      options.range = arg;
    } else {
      throw new FilterError("bad_range", `unexpected argument: ${arg}`);
    }
  }
  if (options.range === "") {
    throw new FilterError("bad_range", "missing block window");
  }
  return options;
}

function requireValue(argv: string[], index: number, flag: string): string {
  const value = argv[index + 1];
  if (value === undefined || value.startsWith("-")) {
    throw new FilterError("bad_flag", `option ${flag} needs a value`);
  }
  return value;
}

export function main(argv: string[]): number {
  if (argv.includes("-h") || argv.includes("--help")) {
    console.log(USAGE);
    return 0;
  }
  try {
    const options = parseArgs(argv);
    const filters = buildFilters({
      range: options.range,
      topics: options.topics,
      address: options.address,
      chunk: options.chunk,
    });
    if (options.json) {
      console.log(JSON.stringify(filters.map(toRpcParams), null, 2));
    } else {
      console.log(summarize(filters));
    }
    return 0;
  } catch (error) {
    if (error instanceof FilterError) {
      console.error(`${error.code}: ${error.message}`);
      return 2;
    }
    throw error;
  }
}

const entry = process.argv[1];
if (entry !== undefined && import.meta.url === pathToFileURL(entry).href) {
  process.exitCode = main(process.argv.slice(2));
}
