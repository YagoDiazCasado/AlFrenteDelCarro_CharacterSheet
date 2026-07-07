/*
 * catalog.js — fetch the 3 global skill trees for a character's current
 * keys. Ported from skills-view.loadCatalog; returns the catalog object so
 * the caller patches state (used by character-select AND the skills view).
 */
import { TREE_CATEGORIES, TREE_KEY_FIELD } from "../state/constants.js";
import { getCatalog } from "./client.js";

export async function fetchCatalog(c) {
  const entries = await Promise.all(
    TREE_CATEGORIES.map(async (category) => {
      const key = c[TREE_KEY_FIELD[category]];
      const nodes = await getCatalog(category, key);
      return [category, { key, nodes }];
    })
  );
  return Object.fromEntries(entries); // { Raza:{key,nodes}, Sangre:{...}, Fe:{...} }
}
