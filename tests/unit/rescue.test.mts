import test from "node:test";
import assert from "node:assert/strict";
import { incidents, rescueSteps } from "../../src/lib/rescue.ts";
test("todo incidente apresenta checklist sem duplicatas, evidências e BO", () => {
  for (const {id} of incidents) {
    const steps = rescueSteps(id);
    assert.equal(new Set(steps.map(step => step.id)).size, steps.length);
    assert.ok(steps.some(step => step.id === "report"));
    assert.ok(steps.some(step => step.id === "account"));
    assert.equal(steps.some(step => step.id === "med"), id === "pix");
    assert.ok(steps.every(step => !step.href || step.href.startsWith("https://www.gov.br/") || step.href.startsWith("https://www.bcb.gov.br/")));
  }
});
