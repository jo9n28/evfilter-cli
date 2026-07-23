# evfilter-cli

Turn a decimal block window and a topic list into concrete `eth_getLogs`
filters. The CLI splits the window into request-sized chunks and normalizes
topics and addresses to lowercase hex.

```sh
node --experimental-strip-types src/cli.ts 18000000-18001000 --topic 0xdd... --chunk 500
```

Output lists each chunk with its hex quantities and topic slot; `--json` prints
the parameter objects instead.

Chunks default to 1000 blocks and are capped at 10000 so a single request stays
inside typical provider limits.

Tests: `node --experimental-strip-types --test tests/*.test.ts`.
