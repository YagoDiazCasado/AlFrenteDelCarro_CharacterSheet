/*
 * rules-view.js
 * Controller for the global Rules tab. Editable entries (title + content):
 * add, edit (save), delete. Not tied to a character. Orchestration only:
 * service -> dom-utils.
 */
import { IDS } from "../store.js";
import * as svc from "../service.js";
import * as ui from "../dom-utils.js";

let rules = [];

export function init() {
  ui.$(IDS.ruleForm).addEventListener("submit", async (e) => {
    e.preventDefault();
    const title = ui.$(IDS.ruleTitleInput).value.trim();
    const content = ui.$(IDS.ruleContentInput).value.trim();
    if (!title && !content) return;
    try {
      await svc.addRule({ title, content });
      ui.$(IDS.ruleTitleInput).value = ""; ui.$(IDS.ruleContentInput).value = "";
      await render();
    } catch (err) { ui.flashError(err.message); }
  });
}

export async function render() {
  try {
    rules = await svc.getRules();
  } catch (err) { return ui.flashError(err.message); }
  ui.renderRules(ui.$(IDS.rulesList), rules, {
    onSave: async (id, payload) => {
      try { await svc.updateRule(id, payload); await render(); }
      catch (err) { ui.flashError(err.message); }
    },
    onDelete: async (id) => {
      try { await svc.deleteRule(id); await render(); }
      catch (err) { ui.flashError(err.message); }
    },
  });
}
