import {PROJECTS, restore} from './simulation.js';

// An import is a single exported simulation, never the browser's slot index.
// Check decoded keys and values, including JSON Unicode escapes, before the
// normal restore path can run migrations or construct derived objects.
export function readVillageFile(data) {
  let raw;
  try {
    raw = JSON.parse(data, (key, value) => {
      if (['__proto__', 'constructor', 'prototype'].includes(key) ||
          key.includes('<') || (typeof value === 'string' && /<[a-z!/?]/i.test(value)) ||
          (typeof value === 'number' && !Number.isFinite(value))) throw Error();
      return value;
    });
  } catch {
    throw Error('This file is damaged or contains invalid data. Choose a Solar Friends JSON export.');
  }
  if (raw?.version !== 2 || !Array.isArray(raw.projects) || raw.projects.some(p =>
      !p || typeof p.key !== 'string' || !Object.hasOwn(PROJECTS, p.key) ||
      (p.number !== undefined && (!Number.isSafeInteger(p.number) || p.number < 1))))
    throw Error('This is not a supported Solar Friends village. Choose a current Story or Sandbox export.');
  const state = restore(data);
  if (!state) throw Error('This village failed validation. No saves were changed.');
  return {mode: state.mode || 'story', data};
}
