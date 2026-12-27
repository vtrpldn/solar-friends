import {saveKey} from './modes.js';

export const SLOT_KEY = 'solar-friends-v2-named-saves-1';
export const RESCUE_PREFIX = SLOT_KEY + '-rescue-';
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
  get length() { return localStorage.length; },
  key: i => localStorage.key(i),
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
  // An interrupted write can leave a named slot pointing at a missing or
  // different autosave. Only an exact match may receive future progress.
  function linked(mode, db, data = storage.getItem(saveKey(mode))) {
    return db.slots.find(slot => slot.id === db.active[mode] && slot.mode === mode && slot.data === data);
  }
  const active = (mode, db, data) => linked(mode, db, data)?.id || null;
  function snapshot(slot, data) {
    if (slot.data !== data) slot.previous = slot.data;
    slot.data = data;
    slot.updated = Date.now();
  }
  function track(mode) {
    const data = storage.getItem(saveKey(mode));
    const db = read(), id = active(mode, db, data);
    // The named index can arrive before its autosave. This tab did not open
    // a coherent revision and must save a copy, even if the keys later agree.
    revisions.set(mode, {id, data, blocked: !!db.active[mode] && !id});
  }
  function changed(mode, db = read(), data = storage.getItem(saveKey(mode))) {
    const old = revisions.get(mode);
    const id = active(mode, db, data);
    return (!!db.active[mode] && !id) || (!!old && (old.blocked || old.id !== id || old.data !== data));
  }
  // Rollback in another renderer can restore an old index even after this
  // tab sees a successful write. Keep each rescue outside that transaction
  // until the player explicitly loads it into a normal named slot.
  function rescue(id) {
    const raw = storage.getItem(RESCUE_PREFIX + id);
    if (!raw) return;
    let slot;
    try { slot = JSON.parse(raw); } catch { return; }
    if (slot?.id === id && ['story','sandbox'].includes(slot.mode) &&
        typeof slot.name === 'string' && typeof slot.data === 'string') return slot;
  }
  function includeRescue(db, id) {
    if (db.slots.some(s=>s.id===id)) return;
    const copy = rescue(id);
    if (copy) db.slots.push(copy);
    return copy;
  }
  function list() {
    const {slots} = read();
    for (let i=0; i<storage.length; i++) {
      const key = storage.key(i);
      if (!key?.startsWith(RESCUE_PREFIX)) continue;
      includeRescue({slots}, key.slice(RESCUE_PREFIX.length));
    }
    return slots.sort((a,b) => b.updated - a.updated);
  }
  function saveCopy(label, mode, data, db = read()) {
    const slot = add(db, label, mode, data);
    if (revisions.get(mode)?.blocked || (db.active[mode] && !active(mode, db))) {
      storage.setItem(RESCUE_PREFIX + slot.id, JSON.stringify(slot));
    } else write(db);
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
    const slot = linked(mode, db, data);
    const protectedSave = !!slot;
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
    revisions.set(mode, {id: db?.active[mode] || null, data});
    // A timestamp is optional if a full storage area can only fit the village.
    if (!db?.active[mode]) {
      try { storage.setItem(updatedKey(mode), String(Date.now())); } catch {}
    }
  }

  function writeProgress(mode, data, expected, fresh) {
    const original = storage.getItem(SLOT_KEY), db = parse(original);
    const stored = storage.getItem(saveKey(mode)), slot = linked(mode, db, stored);
    if ((expected !== undefined && (slot?.id ?? null) !== expected) || changed(mode, db, stored)) return false;
    if (slot) snapshot(slot, data);
    // Restart saves the old village and detaches it in the same commit as
    // the new autosave. A failed write rolls back both index changes.
    if (fresh !== undefined) delete db.active[mode];
    commit(mode, fresh ?? data, slot ? db : null, original);
    return true;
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
    const original = storage.getItem(SLOT_KEY), db = parse(original);
    const copy = includeRescue(db, id);
    if (copy && db.active[copy.mode] && !active(copy.mode, db))
      throw Error('The active save is inconsistent. Your separate copy is safe. Wait for the other tab to finish or export the copy before replacing the active save.');
    const slot = find(db, id);
    if (previous && !slot.previous) throw Error('No recovery copy available.');
    const data = previous ? slot.previous : slot.data;
    replace({original, db, mode: slot.mode, data, slot, previous}, options);
    if (copy) storage.removeItem(RESCUE_PREFIX + id);
    return slot;
  }

  return {
    track,
    changed: mode => changed(mode),
    active: mode => active(mode, read()),
    copy: (label, mode, data) => saveCopy(label, mode, data),
    current: mode => current(mode),
    list,
    create(label, mode, data) {
      const original = storage.getItem(SLOT_KEY), db = parse(original);
      if (changed(mode, db)) return saveCopy(label, mode, data, db);
      const slot = add(db, label, mode, data);
      db.active[mode] = slot.id;
      commit(mode, data, db, original);
      return slot;
    },
    autosave: (mode, data, expected) => writeProgress(mode, data, expected),
    restart: (mode, current, fresh, expected) => writeProgress(mode, current, expected, fresh),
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
      const copy = includeRescue(db, id);
      editable(db, id, expected).name = name(label);
      if (copy) storage.setItem(RESCUE_PREFIX + id, JSON.stringify(copy));
      else write(db);
    },
    remove(id, expected) {
      const db = read();
      const copy = includeRescue(db, id);
      const {mode} = editable(db, id, expected);
      if (copy) return storage.removeItem(RESCUE_PREFIX + id);
      const detaching = active(mode, db) === id;
      if (detaching && changed(mode, db)) throw Error('Another tab is playing this village. Its save was kept.');
      db.slots = db.slots.filter(s => s.id !== id);
      if (detaching) delete db.active[mode];
      write(db);
      if (detaching && revisions.has(mode)) revisions.get(mode).id = null;
    },
  };
}
