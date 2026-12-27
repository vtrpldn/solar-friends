import {saveKey} from './modes.js';

// Reading a rejected save must never become permission to start autosaving a new village.
export function loadVillage(storage, key, restore) {
  const raw = storage.getItem(key);
  if (raw === null) return null;
  const village = restore(raw);
  if (!village || saveKey(village.mode) !== key) throw new Error('Save could not be restored. Original data preserved; autosaving blocked.');
  return village;
}
