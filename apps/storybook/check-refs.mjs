import assert from "node:assert/strict";
import { catalogRefs } from "./.storybook/refs.ts";

assert.deepEqual(catalogRefs(), {});
const sample = { title: "Library", url: "https://example.com/design/" };
assert.deepEqual(catalogRefs(JSON.stringify({
  "design-kit": { ...sample, extra: "ignored" },
  preview: { title: "Preview", url: "http://127.0.0.1:6007/" },
})), {
  "design-kit": { ...sample, url: "https://example.com/design" },
  preview: { title: "Preview", url: "http://127.0.0.1:6007" },
});

for (const invalid of ["null", "[]", "{", '{"__proto__":{}}', '{"kit":null}']) {
  assert.throws(() => catalogRefs(invalid));
}
for (const id of ["local", "Uppercase", "space here", "constructor"]) {
  assert.throws(() => catalogRefs(JSON.stringify({ [id]: sample })));
}
for (const url of ["file:///tmp", "relative", "http://example.org", "https://user:pass@example.org",
  "https://example.org/?token=private", "https://example.org/#story"]) {
  assert.throws(() => catalogRefs(JSON.stringify({ kit: { ...sample, url } })));
}
