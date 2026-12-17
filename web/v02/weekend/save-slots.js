import {saveKey} from './modes.js';

export const SLOT_KEY = 'solar-friends-v2-named-saves-1';
const updatedKey = mode => saveKey(mode) + '-updated';
const parse = raw => raw ? JSON.parse(raw) : {slots: [], active: {}};
function name(value) {
  value = String(value).trim().slice(0, 60);
  if (!value) throw Error('Give your village a name.');
  return value;
}
function find(db, id) {
  const slot = db.slots.find(s => s.id === id);
  if (!slot) throw Error('Save not found.');
  return slot;
}
function add(db, label, mode, data, updated = Date.now()) {
  const slot = {id: crypto.randomUUID(), name: name(label), mode, data, updated};
  db.slots.push(slot);
  return slot;
}

export function saveSlots(storage) {
  const read = () => parse(storage.getItem(SLOT_KEY));
  const write = db => storage.setItem(SLOT_KEY, JSON.stringify(db));

  function current(mode, db) {
    const data = storage.getItem(saveKey(mode));
    if (data === null) return null;
    // Keep raw autosaves exportable even when the named save index is damaged.
    if (!db) {
      try { db = read(); } catch { return {mode, data}; }
    }
    const slot = db.slots.find(s => s.id === db.active[mode]);
    const protectedSave = slot?.data === data;
    const updated = protectedSave ? slot.updated : Number(storage.getItem(updatedKey(mode))) || null;
    return {mode, data, updated, protectedSave, name: protectedSave ? slot.name : null};
  }

  // Never overwrite the only copy before the named saves have been written.
  // If the second write runs out of space, restore the previous index as well.
  function commit(mode, data, db, original) {
    if (db) write(db);
    try {
      storage.setItem(saveKey(mode), data);
    } catch (error) {
      if (db) {
        if (original === null) storage.removeItem(SLOT_KEY);
        else storage.setItem(SLOT_KEY, original);
      }
      throw error;
    }
    // A timestamp is optional if a full storage area can only fit the village.
    if (!db?.active[mode]) {
      try { storage.setItem(updatedKey(mode), String(Date.now())); } catch {}
    }
  }

  function replace({original, db, mode, data, slot, previous}, {decision, expected, source} = {}) {
    const old = current(mode, db);
    if (source !== undefined && source !== data)
      throw Error('The selected save changed. Reopen this screen to check it before loading.');
    if (expected !== undefined && (old?.data ?? null) !== expected)
      throw Error('The autosave changed. Reopen this screen to check it before loading.');
    if (old && !old.protectedSave && old.data !== data) {
      if (decision === 'copy') {
        const label = mode === 'story' ? 'Story' : 'Sandbox';
        add(db, label + ' copy · ' + new Date().toLocaleString(), mode, old.data, old.updated || Date.now());
      } else if (decision !== 'replace') {
        throw Error('Save a copy or confirm replacement first.');
      }
    }
    if (slot) {
      if (previous) [slot.data, slot.previous] = [slot.previous, slot.data];
      slot.updated = Date.now();
      db.active[mode] = slot.id;
    } else delete db.active[mode];
    commit(mode, data, db, original);
  }

  function load(id, previous, options) {
    const original = storage.getItem(SLOT_KEY), db = parse(original), slot = find(db, id);
    if (previous && !slot.previous) throw Error('No recovery copy available.');
    const data = previous ? slot.previous : slot.data;
    replace({original, db, mode: slot.mode, data, slot, previous}, options);
    return slot;
  }

  return {
    active: mode => read().active[mode] || null,
    current: mode => current(mode),
    list: () => read().slots.sort((a,b) => b.updated - a.updated),
    create(label, mode, data) {
      const original = storage.getItem(SLOT_KEY), db = parse(original);
      const slot = add(db, label, mode, data);
      db.active[mode] = slot.id;
      commit(mode, data, db, original);
      return slot;
    },
    autosave(mode, data, expected) {
      const original = storage.getItem(SLOT_KEY), db = parse(original);
      if (expected !== undefined && (db.active[mode] || null) !== expected) return false;
      const slot = db.slots.find(s => s.id === db.active[mode]);
      if (slot) {
        if (slot.data !== data) slot.previous = slot.data;
        slot.data = data;
        slot.updated = Date.now();
      }
      commit(mode, data, slot ? db : null, original);
      return true;
    },
    detach(mode) {
      const db = read();
      delete db.active[mode];
      write(db);
    },
    start(mode, data, options) {
      const original = storage.getItem(SLOT_KEY);
      replace({original, db: parse(original), mode, data}, options);
    },
    load: (id, options) => load(id, false, options),
    recover: (id, options) => load(id, true, options),
    rename(id, label) {
      const db = read();
      find(db, id).name = name(label);
      write(db);
    },
    remove(id) {
      const db = read();
      db.slots = db.slots.filter(s => s.id !== id);
      for (const mode of Object.keys(db.active)) if (db.active[mode] === id) delete db.active[mode];
      write(db);
    },
  };
}
