import { test } from "node:test";
import assert from "node:assert/strict";
import { toE164 } from "./voice-calls.ts";
test("converts local Ghana numbers", () => { assert.equal(toE164("059 960 7881"), "+233599607881"); });
test("rejects junk", () => { assert.equal(toE164("123"), null); });
