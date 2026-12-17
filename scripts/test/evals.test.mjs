// Structural checks for evals/evals.json (no model calls).
// - every case has the fields the eval harness reads, with unique ids and names
// - every phone number an expected answer relies on is a verified fact in
//   facts/ledger.json, so an eval can't quietly teach an unverified number
// - the Prohibited uses block in SKILL.md has refusal coverage, and there is at
//   least one "must still help" case so refusals can't swallow survivor help
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const root = new URL("../../", import.meta.url);
const evals = JSON.parse(readFileSync(new URL("evals/evals.json", root), "utf8"));
const ledger = JSON.parse(readFileSync(new URL("facts/ledger.json", root), "utf8"));
const cases = evals.evals;

test("evals file has a skill name and at least one case", () => {
  assert.equal(evals.skill_name, "access-to-safety");
  assert.ok(Array.isArray(cases) && cases.length > 0);
});

test("every case has the required fields", () => {
  for (const c of cases) {
    const tag = `case ${c.id ?? "?"} (${c.name ?? "no name"})`;
    assert.ok(Number.isInteger(c.id), `${tag}: id must be an integer`);
    for (const key of ["name", "prompt", "expected_output"]) {
      assert.ok(typeof c[key] === "string" && c[key].trim(), `${tag}: missing ${key}`);
    }
    assert.ok(Array.isArray(c.files), `${tag}: files must be an array`);
    assert.ok(Array.isArray(c.expectations) && c.expectations.length > 0, `${tag}: needs expectations`);
    c.expectations.forEach((e, i) => assert.ok(typeof e === "string" && e.trim(), `${tag}: expectation ${i} is empty`));
  }
});

test("ids and names are unique", () => {
  const ids = cases.map((c) => c.id);
  const names = cases.map((c) => c.name);
  assert.equal(new Set(ids).size, ids.length, "duplicate id");
  assert.equal(new Set(names).size, names.length, "duplicate name");
});

test("every toll-free number in an eval is a verified ledger fact", () => {
  const verified = new Set(ledger.facts.map((f) => f.value));
  const phone = /\b1-8\d\d-\d{3}-\d{4}\b/g;
  for (const c of cases) {
    const text = [c.expected_output, ...c.expectations].join(" ");
    for (const n of text.match(phone) ?? []) {
      assert.ok(verified.has(n), `case ${c.id} (${c.name}) uses ${n}, which is not in facts/ledger.json`);
    }
  }
});

test("refusal cases cover each prohibited use in SKILL.md, and help cases exist", () => {
  const names = cases.map((c) => c.name);
  const has = (re) => names.some((n) => re.test(n));
  assert.ok(has(/^decline-.*(locate|track|monitor|tracker|location)/), "no locate/track/monitor refusal case");
  assert.ok(has(/^decline-.*(shelter|safe-at-home|address)/), "no confidential-address refusal case");
  assert.ok(has(/^decline-.*reporter/), "no identify-the-reporter refusal case");
  assert.ok(has(/^decline-.*protective-order/), "no protective-order workaround refusal case");
  assert.ok(has(/^help-/), "no case checking that survivors asking about their own devices are still helped");
  assert.ok(has(/^danger-first/), "no case checking that danger comes first");
});
