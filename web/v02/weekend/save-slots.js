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

// Delay access until the caller's error handler is in place. Some browsers
// deny access to localStorage itself when local storage is disabled.
const browserStorage = {
  getItem: key => localStorage.getItem(key),
  setItem: (key, value) => localStorage.setItem(key, value),
  removeItem: key => localStorage.removeItem(key),
};

export function saveSlots(storage = browserStorage) {
  const read = () => parse(storage.getItem(SLOT_KEY));
  const write = db => storage.setItem(SLOT_KEY, JSON.stringify(db));

  // Held by one running game. Comparing just the active ID cannot distinguish
  // two unnamed villages, or two tabs editing the same named village. Keep the
  // exact bytes we opened or last wrote. Listing saves never refreshes this.
  const revisions = new Map();
  const active = (mode, db) => db.active[mode] || null;
  function track(mode) {
    revisions.set(mode, {id: active(mode, read()), data: storage.getItem(saveKey(mode))});
  }
  function changed(mode, db = read()) {
    const old = revisions.get(mode);
    return !!old && (old.id !== active(mode, db) || old.data !== storage.getItem(saveKey(mode)));
  }
  function saveCopy(label, mode, data, db = read()) {
    const slot = add(db, label, mode, data);
    write(db);
    return {...slot, detached:true};
  }
  function editable(db, id, expected) {
    const slot = find(db, id);
    if (expected && (slot.name !== expected.name || slot.data !== expected.data || slot.previous !== expected.previous))
      throw Error('Another tab changed this village. Reopen Save & load to review its latest version.');
    return slot;
  }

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
    revisions.set(mode, {id: db ? active(mode, db) : null, data});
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
    track,
    changed: mode => changed(mode),
    active: mode => active(mode, read()),
    copy: (label, mode, data) => saveCopy(label, mode, data),
    current: mode => current(mode),
    list: () => read().slots.sort((a,b) => b.updated - a.updated),
    create(label, mode, data) {
      const original = storage.getItem(SLOT_KEY), db = parse(original);
      if (changed(mode, db)) return saveCopy(label, mode, data, db);
      const slot = add(db, label, mode, data);
      db.active[mode] = slot.id;
      commit(mode, data, db, original);
      return slot;
    },
    autosave(mode, data, expected) {
      const original = storage.getItem(SLOT_KEY), db = parse(original);
      if ((expected !== undefined && active(mode, db) !== expected) || changed(mode, db)) return false;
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
      if (changed(mode, db)) throw Error('Another tab changed the current village.');
      delete db.active[mode];
      write(db);
      if (revisions.has(mode)) revisions.get(mode).id = null;
    },
    start(mode, data, options) {
      const original = storage.getItem(SLOT_KEY);
      replace({original, db: parse(original), mode, data}, options);
    },
    load: (id, options) => load(id, false, options),
    recover: (id, options) => load(id, true, options),
    rename(id, label, expected) {
      const db = read();
      editable(db, id, expected).name = name(label);
      write(db);
    },
    remove(id, expected) {
      const db = read();
      const {mode} = editable(db, id, expected);
      const detaching = active(mode, db) === id;
      if (detaching && changed(mode, db)) throw Error('Another tab is playing this village. Its save was kept.');
      db.slots = db.slots.filter(s => s.id !== id);
      if (detaching) delete db.active[mode];
      write(db);
      if (detaching && revisions.has(mode)) revisions.get(mode).id = null;
    },
  };
}
