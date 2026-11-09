import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const source=readFileSync("clients__calendar/cc_mtr_1/resources/css/app.css","utf8");
const block=source.slice(source.indexOf(":root, body {"),source.indexOf("}",source.indexOf(":root, body {")));
assert.ok(block.includes("--color-primary: var(--ui-color-"));
assert.ok(block.includes("--color-text-primary: var(--ui-color-"));
assert.ok(block.includes("--color-bg-primary: var(--ui-color-"));
assert.ok(!/--[\w-]+:\s*#[a-f0-9]/i.test(block));
console.log("Calendar semantic defaults resolve on the body token scope.");
