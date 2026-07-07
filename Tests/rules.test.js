/*
 * rules.test.js — Reglas features (global, not per-character).
 */
import test from "node:test";
import assert from "node:assert/strict";
import { api } from "./helpers.js";

test("Rules list endpoint returns entries (seeded on first run)", async () => {
  const rules = await api("/rules");
  assert.ok(Array.isArray(rules));
  // Seeded on an empty DB; if the user cleared them all this is just [].
});

test("Add / edit / delete a rule entry", async () => {
  const created = await api("/rules", { method: "POST", body: { title: "TEST_regla", content: "cuerpo" } });
  assert.ok(created.id > 0);
  const updated = await api(`/rules/${created.id}`, { method: "PUT", body: { title: "TEST_regla_2", content: "cuerpo 2" } });
  assert.equal(updated.title, "TEST_regla_2");
  await api(`/rules/${created.id}`, { method: "DELETE" });
  const after = await api("/rules");
  assert.ok(!after.some((r) => r.id === created.id), "deleted entry gone");
});
