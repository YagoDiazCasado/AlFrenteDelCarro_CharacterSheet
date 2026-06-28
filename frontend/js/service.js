/*
 * service.js
 * NETWORK LAYER ONLY. Thin fetch() wrappers around the C# REST API for the
 * full "Al Frente del Carro" sheet: character, dynamic vitals, portrait,
 * multi-container inventory, equipment, weapons, global skill catalog +
 * per-character skill picks, and prayers. Returns parsed JSON (throws on
 * non-2xx). Imports only API_BASE. No DOM, no UI state.
 */
import { API_BASE } from "./store.js";

async function request(path, { method = "GET", body } = {}) {
  const opts = { method, headers: { "Content-Type": "application/json" } };
  if (body !== undefined) opts.body = JSON.stringify(body);
  const res = await fetch(`${API_BASE}${path}`, opts);
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`${res.status} ${res.statusText}: ${text}`);
  }
  if (res.status === 204) return null;
  return res.json();
}

// --- meta ---
export const getHealth = () => request("/health");

// --- players ---
export const getPlayers = () => request("/players");
export const createPlayer = (name) => request("/players", { method: "POST", body: { name } });
export const deletePlayer = (id) => request(`/players/${id}`, { method: "DELETE" });
export const getPlayerCharacters = (id) => request(`/players/${id}/characters`);

// --- multi-map (caravan owns many maps) ---
export const getMaps = (playerId) => request(`/players/${playerId}/maps`);
export const createMap = (playerId, payload) => request(`/players/${playerId}/maps`, { method: "POST", body: payload });
export const getMap = (mapId) => request(`/maps/${mapId}`);
export const updateMap = (mapId, payload) => request(`/maps/${mapId}`, { method: "PUT", body: payload });
export const deleteMap = (mapId) => request(`/maps/${mapId}`, { method: "DELETE" });
export const moveMapToken = (mapId, charId, payload) => request(`/maps/${mapId}/token/${charId}`, { method: "PUT", body: payload });
export const moveCaravanToken = (mapId, payload) => request(`/maps/${mapId}/caravan-token`, { method: "PUT", body: payload });
export const setCharIcon = (charId, tokenImage) => request(`/characters/${charId}/map-token-image`, { method: "PUT", body: { tokenImage } });

// --- character ---
export const getCharacter = (id) => request(`/characters/${id}`);
export const createCharacter = (payload) => request("/characters", { method: "POST", body: payload });
export const updateCharacter = (id, payload) => request(`/characters/${id}`, { method: "PUT", body: payload });
export const deleteCharacter = (id) => request(`/characters/${id}`, { method: "DELETE" });
export const cloneCharacter = (id) => request(`/characters/${id}/clone`, { method: "POST" });
export const setProtect = (id, prot) => request(`/characters/${id}/protect`, { method: "PUT", body: { protected: prot } });
export const generateEnemy = (playerId, payload) => request(`/players/${playerId}/generate-enemy`, { method: "POST", body: payload });
export const setVitals = (id, payload) => request(`/characters/${id}/vitals`, { method: "PUT", body: payload });
export const setImage = (id, imageData) => request(`/characters/${id}/image`, { method: "PUT", body: { imageData } });
export const setLayout = (id, json) => request(`/characters/${id}/layout`, { method: "PUT", body: { json } });
export const setInventorySettings = (id, payload) => request(`/characters/${id}/inventory-settings`, { method: "PUT", body: payload });

// --- inventory ---
export const addInventory = (id, payload) => request(`/characters/${id}/inventory`, { method: "POST", body: payload });
export const updateInventory = (id, itemId, payload) => request(`/characters/${id}/inventory/${itemId}`, { method: "PUT", body: payload });
export const moveInventory = (id, itemId, container) => request(`/characters/${id}/inventory/${itemId}/move`, { method: "PUT", body: { container } });
export const deleteInventory = (id, itemId) => request(`/characters/${id}/inventory/${itemId}`, { method: "DELETE" });

// --- equipment ---
export const upsertEquipment = (id, payload) => request(`/characters/${id}/equipment`, { method: "PUT", body: payload });
export const toggleEquipment = (id, pieceId) => request(`/characters/${id}/equipment/${pieceId}/toggle`, { method: "PUT" });
export const deleteEquipment = (id, pieceId) => request(`/characters/${id}/equipment/${pieceId}`, { method: "DELETE" });

// --- weapons ---
export const upsertWeapon = (id, payload) => request(`/characters/${id}/weapons`, { method: "PUT", body: payload });
export const deleteWeapon = (id, weaponId) => request(`/characters/${id}/weapons/${weaponId}`, { method: "DELETE" });

// --- skill picks (per character) ---
export const chooseSkill = (id, category, option) => request(`/characters/${id}/skill-choice`, { method: "POST", body: { category, option } });
export const undoSkill = (id) => request(`/characters/${id}/skill-choice/last`, { method: "DELETE" });

// --- global skill catalog ---
export const getCatalog = (category, key) => request(`/skills/catalog?category=${encodeURIComponent(category)}&key=${encodeURIComponent(key)}`);
export const upsertCatalog = (payload) => request("/skills/catalog", { method: "POST", body: payload });
export const deleteCatalog = (nodeId) => request(`/skills/catalog/${nodeId}`, { method: "DELETE" });

// --- rules (global) ---
export const getRules = () => request("/rules");
export const addRule = (payload) => request("/rules", { method: "POST", body: payload });
export const updateRule = (id, payload) => request(`/rules/${id}`, { method: "PUT", body: payload });
export const deleteRule = (id) => request(`/rules/${id}`, { method: "DELETE" });

// --- prayers (oraciones) ---
export const addOracion = (id, payload) => request(`/characters/${id}/oraciones`, { method: "POST", body: payload });
export const deleteOracion = (id, oracionId) => request(`/characters/${id}/oraciones/${oracionId}`, { method: "DELETE" });
