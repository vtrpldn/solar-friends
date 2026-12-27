import {saveSlots} from './save-slots.js';
import {readVillageFile} from './save-import.js';
import {photos,addAlbum,removeAlbum} from './photo-store.js';
import {albumKey,packVillage,unpackVillage,withAlbum} from './village-file.js';
import {restore} from './simulation.js';
import {calendar} from './weather.js';
import {registerWorld, settingsFor} from './world-settings.js';

const modeName = mode => mode === 'sandbox' ? 'Sandbox' : 'Story';
export const savedAt = time => new Date(time).toLocaleString(undefined, {dateStyle:'medium',timeStyle:'short'});
function details(save) {
  let day;
  try { day = calendar(JSON.parse(save.data).time).absoluteDay + 1; } catch {}
  const played = save.updated && savedAt(save.updated);
  return [Number.isFinite(day) && 'Day ' + day, played && 'Last played ' + played].filter(Boolean).join(' · ');
}

// Pictures are a bonus. If they cannot be read, the village still exports.
async function download(save, status) {
  let data = save.data, lost = false;
  const key = albumKey(data);
  if (key) {
    try { data = packVillage(data, await photos(key)); }
    catch { lost = true; }
  }
  status.textContent = lost ? 'Village exported without its photo album. This browser could not read the pictures.' : '';
  const url = URL.createObjectURL(new Blob([data], {type:'application/json'}));
  const link = document.createElement('a');
  link.href = url;
  link.download = (save.name || modeName(save.mode) + ' autosave') + '.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function installSaveDialog(button, {
  slots = saveSlots(), current, beforeOpen = () => {}, afterClose = () => {}, onSaved = () => {}, beforeNavigate = () => {},
} = {}) {
  const dialog = document.createElement('dialog');
  dialog.className = 'village-saves';
  dialog.setAttribute('aria-labelledby', 'village-saves-title');
  dialog.innerHTML = `
    <h2 id="village-saves-title">Your saved villages</h2>
    <p>Each mode keeps one autosave in this browser. Name a village to keep it when you start another.</p>
    <form class="save-current">
      <label>Village name <input maxlength="60" required placeholder="Name this village"></label>
      <button class="primary-action">Save as new village</button>
    </form>
    <p role="status"></p>
    <div class="save-list"></div>
    <div class="save-foot">
      <button type="button" class="save-close">Close</button>
      <button type="button" class="save-import">Import village…</button>
      <input type="file" accept=".json,application/json" aria-label="Choose a village file" hidden>
    </div>`;
  const preview = document.createElement('dialog');
  preview.className = 'save-preview';
  preview.setAttribute('aria-labelledby', 'save-preview-title');
  preview.innerHTML = `
    <form>
      <h2 id="save-preview-title">Import village</h2>
      <strong></strong>
      <p>The village will appear in Named villages. Both current autosaves will stay in place.</p>
      <label>Imported village name <input required maxlength="60"></label>
      <p role="status"></p>
      <div class="dialog-actions">
        <button type="button" autofocus>Cancel</button>
        <button type="submit" class="primary-action">Import as new village</button>
      </div>
    </form>`;
  const prompt = document.createElement('dialog');
  prompt.className = 'save-replace';
  prompt.setAttribute('aria-labelledby', 'save-replace-title');
  prompt.innerHTML = `
    <h2 id="save-replace-title">Keep your current progress?</h2>
    <p></p>
    <div class="dialog-actions">
      <button autofocus data-decision="cancel">Cancel</button>
      <button data-decision="replace" class="destructive">Replace and load</button>
      <button data-decision="copy" class="primary-action">Save a copy and load</button>
    </div>`;
  const removal = document.createElement('dialog');
  removal.className = 'save-replace';
  removal.setAttribute('aria-labelledby', 'save-delete-title');
  removal.innerHTML = `
    <h2 id="save-delete-title">Delete this village?</h2>
    <p></p>
    <div class="dialog-actions">
      <button autofocus>Keep village</button>
      <button class="destructive">Delete village</button>
    </div>`;
  const style = document.createElement('style');
  style.textContent = `
    .village-saves { width: min(740px, 90vw); max-width: none; max-height: 90vh; }
    .village-saves[open] { display: flex; flex-direction: column; }
    .village-saves > p { margin: 0 0 12px; }
    .village-saves [role=status]:empty { display: none; }
    .village-saves [role=status] { font-weight: 600; color: var(--danger); }
    .village-saves button, .save-replace button { margin: 0; font-size: 14px; flex: none; }
    .village-saves .save-foot { display: flex; justify-content: space-between; gap: 10px; margin-top: 14px; }
    .save-preview { width: min(460px, 90vw); }
    .save-preview label { display: grid; gap: 5px; font-weight: 600; }
    .save-preview [role=status] { color: var(--danger); }
    .village-saves .save-list { overflow: auto; }
    .village-saves h3 { font-size: 17px; margin: 0 0 6px; }
    .village-saves article + h3 { margin-top: 20px; }
    .village-saves article, .save-current { display: flex; gap: 10px; flex-wrap: wrap; align-items: center; }
    .village-saves article { border-top: 1px solid var(--rule); padding: 12px 0; }
    .village-saves article[data-autosave] { background: #e8edcf; border-radius: var(--radius-control); padding: 14px; border: 0; margin-top: 7px; }
    .village-saves article[data-damaged] { background: #f5e2c4; }
    .village-saves article > div { flex: 1; min-width: 180px; overflow-wrap: anywhere; }
    .village-saves article small { display: block; margin-top: 3px; font: inherit; font-size: 13px; letter-spacing: normal; color: #536041; }
    .village-saves article .save-tools { display: flex; flex: 0 0 100%; flex-wrap: wrap; gap: 8px; }
    .village-saves input { min-width: 0; padding: 8px 10px; }
    .village-saves article input { width: 100%; }
    .village-saves .save-current { margin-bottom: 14px; align-items: end; }
    .village-saves .save-current label { display: grid; flex: 1; gap: 5px; }
    .save-replace { max-width: 560px; }
    .save-replace p { overflow-wrap: anywhere; }
  `;
  document.head.append(style);
  document.body.append(dialog, prompt, preview, removal);
  const form = dialog.querySelector('form'), status = dialog.querySelector('[role=status]');
  const list = dialog.querySelector('.save-list');
  const chooseFile = dialog.querySelector('[type=file]'), importButton = dialog.querySelector('.save-import');
  let unsaved = false, separateCopy = false, reading = 0;

  // Do not navigate away from newer, in-memory progress after a failed write.
  function checkProgress() {
    if (unsaved) throw Error('Current progress could not autosave. Save a named copy before loading another village.');
    if (current && !separateCopy && slots.changed(current().mode))
      throw Error('Another tab changed the village. Save a named copy of this tab first.');
  }

  function attempt(action, output = status) {
    try { action(); }
    catch (error) {
      if (error.name === 'QuotaExceededError')
        output.textContent = 'Browser storage is full. Your current save is intact. Export it before freeing space.';
      else if (error.name === 'SecurityError')
        output.textContent = 'This browser blocked local storage. Allow storage to use saved villages.';
      else output.textContent = error.message || 'Could not save. Check browser storage and try again.';
    }
  }
  function control(label, action) {
    const button = document.createElement('button');
    button.textContent = label;
    button.onclick = () => attempt(action);
    return button;
  }
  function navigate(mode) {
    checkProgress();
    beforeNavigate();
    location.href = './?mode=' + mode;
  }
  function inspect(read) {
    // restore() registers terrain by seed. Inspecting a save must not change
    // the open game's terrain if two villages share a map seed.
    const seed = current && JSON.parse(current().data).landSeed;
    const settings = current && settingsFor(seed);
    try {
      return read();
    } finally {
      if (current) registerWorld(seed, settings);
    }
  }

  function valid(save) {
    const state = inspect(() => restore(save.data));
    return !!state && (state.mode || 'story') === save.mode;
  }

  // Preview is read-only. The import never becomes active unless the player
  // later chooses Load, which has its own protection for unnamed saves.
  importButton.onclick = () => chooseFile.click();
  chooseFile.onchange = async () => {
    const file = chooseFile.files[0];
    if (!file) return;
    chooseFile.value = '';
    const request = ++reading;
    status.textContent = 'Checking village…';
    try {
      if (file.size > 110 * 1024 * 1024) throw Error('Choose a village file up to 110 MB.');
      const {data: raw, photos: pictures} = unpackVillage(await file.text());
      if (raw.length > 10 * 1024 * 1024) throw Error('This village is over 10 MB without its photos. Choose a smaller one.');
      if (request !== reading || !dialog.open) return;
      const imported = inspect(() => readVillageFile(raw));
      const label = preview.querySelector('input'), error = preview.querySelector('[role=status]');
      label.value = file.name.replace(/\.json$/i, '').trim().slice(0, 60) || 'Imported village';
      preview.querySelector('strong').textContent = modeName(imported.mode) + ' · ' + details(imported) +
        (pictures.length ? ' · ' + pictures.length + (pictures.length === 1 ? ' photo' : ' photos') : '');
      error.textContent = '';
      let importing = false;
      preview.querySelector('form').onsubmit = async event => {
        event.preventDefault();
        if (importing) return;
        importing = true;
        // The pictures get an album of their own, so the one in this browser is never touched.
        let key = null, lost = false;
        if (pictures.length) {
          key = crypto.randomUUID();
          try { await addAlbum(key, pictures); }
          catch { key = null; lost = true; }
        }
        let saved = false;
        if (request === reading && preview.open) attempt(() => {
          const slot = slots.copy(label.value, imported.mode, key ? withAlbum(imported.data, key) : imported.data);
          saved = true;
          preview.close();
          render();
          status.textContent = 'Imported “' + slot.name + '”. Choose Load to play.' +
            (lost ? ' Its photo album could not be stored in this browser.' : '');
          list.querySelector('[data-slot="' + slot.id + '"] .load-village')?.focus();
        }, error);
        if (key && !saved) removeAlbum(key).catch(() => {});
        importing = false;
      };
      status.textContent = '';
      preview.showModal();
    } catch (error) {
      if (request === reading) status.textContent = error.message || 'Could not read this village file.';
    }
  };
  preview.querySelector('[type=button]').onclick = () => preview.close();
  preview.onclose = () => { preview.querySelector('form').onsubmit = null; };

  function load(slot, previous = false) {
    checkProgress();
    const source = previous ? slot.previous : slot.data;
    if (!valid({...slot, data:source}))
      throw Error('This save could not be loaded. Your progress is intact. You can still export the save.');
    const old = slots.current(slot.mode);
    const proceed = decision => {
      const options = {decision, expected: old?.data ?? null, source};
      checkProgress();
      if (previous) slots.recover(slot.id, options);
      else slots.load(slot.id, options);
      navigate(slot.mode);
    };
    if (!old || old.protectedSave || old.data === source) return proceed();
    const target = previous ? 'the previous save of ' : '';
    prompt.querySelector('p').textContent =
      'Loading ' + target + '“' + slot.name + '” will replace your unnamed ' + modeName(old.mode) +
      ' autosave. Save a named copy first to keep both villages.';
    prompt.onclick = event => {
      const decision = event.target.dataset.decision;
      if (!decision) return;
      prompt.close();
      if (decision !== 'cancel') attempt(() => proceed(decision));
    };
    prompt.showModal();
  }

  function heading(title) {
    const h = document.createElement('h3');
    h.textContent = title;
    list.append(h);
  }
  function row(title, subtitle) {
    const article = document.createElement('article'), info = document.createElement('div');
    const name = document.createElement('strong'), meta = document.createElement('small');
    name.textContent = title;
    meta.textContent = subtitle;
    info.append(name, meta);
    article.append(info);
    list.append(article);
    return article;
  }
  function autosave(mode) {
    const save = slots.current(mode);
    const title = modeName(mode) + (save ? ' · ' + (save.name || 'Unnamed') : '');
    const article = row(title, save ? details(save) : 'No autosave yet');
    article.dataset.autosave = mode;
    if (!save) return;
    if (valid(save)) {
      article.append(control('Continue', () => {
        if (current?.().mode === mode && !separateCopy) dialog.close();
        else navigate(mode);
      }));
    } else {
      article.dataset.damaged = '';
      article.querySelector('small').textContent = 'Cannot load this autosave. Export it to keep a copy.';
    }
    article.append(control('Export save', () => download(save, status)));
  }
  function named(slot) {
    const article = row(slot.name, modeName(slot.mode) + ' · ' + details(slot));
    article.dataset.slot = slot.id;
    const input = document.createElement('input');
    input.value = slot.name;
    input.maxLength = 60;
    input.setAttribute('aria-label', 'Rename ' + slot.name);
    article.querySelector('strong').replaceWith(input);
    const loadButton = control('Load', () => load(slot));
    loadButton.className = 'load-village';
    article.append(control('Rename', () => {
      slots.rename(slot.id, input.value, slot);
      render();
    }), loadButton);
    const tools = document.createElement('div');
    tools.className = 'save-tools';
    if (slot.previous) tools.append(control('Load previous save', () => load(slot, true)));
    tools.append(control('Export save', () => download(slot, status)), control('Delete', () => {
      const active = slots.active(slot.mode) === slot.id;
      const note = active ? ' The current autosave will stay unnamed.' : '';
      removal.querySelector('p').textContent =
        '“' + slot.name + '” and its recovery copy will be deleted.' + note + ' This cannot be undone.';
      const [keep, remove] = removal.querySelectorAll('button');
      keep.onclick = () => removal.close();
      remove.onclick = () => {
        removal.close();
        attempt(() => {
          slots.remove(slot.id, slot);
          if (active && current?.().mode === slot.mode) onSaved({id:null});
          render();
        });
      };
      removal.showModal();
    }));
    article.append(tools);
  }
  function render() {
    list.replaceChildren();
    if (unsaved) {
      let conflict = false;
      try { conflict = slots.changed(current().mode); } catch {}
      const rowNow = row('Unsaved changes', conflict
        ? 'Autosave blocked. The saved village changed or its files do not match. Save a separate copy or export this tab’s progress before leaving.'
        : 'Autosave failed. Keep this tab open until you save a copy or export your progress.');
      rowNow.dataset.damaged = '';
      rowNow.append(control('Export current progress', () => download(current(), status)));
    }
    heading('Current autosaves');
    autosave('story');
    autosave('sandbox');
    heading('Named villages');
    const all = slots.list();
    if (!all.length) {
      const hint = document.createElement('p');
      hint.textContent = current ? 'Give your village a name above to save it here.' :
        'While playing, choose Save & load under View & options to name and keep a village.';
      list.append(hint);
    }
    for (const slot of all) named(slot);
  }

  form.hidden = !current;
  form.onsubmit = event => {
    event.preventDefault();
    attempt(() => {
      const value = current();
      const slot = slots.create(form.querySelector('input').value, value.mode, value.data);
      separateCopy = !!slot.detached;
      if (!separateCopy) onSaved(slot);
      unsaved = false;
      form.reset();
      status.textContent = separateCopy
        ? 'Saved a separate copy. Autosave is still blocked in this tab. Load your copy to continue playing it.'
        : 'Village saved. Progress now autosaves to this slot.';
      render();
    });
  };
  button.onclick = () => {
    unsaved = beforeOpen() === false;
    separateCopy = false;
    status.textContent = '';
    attempt(render);
    dialog.showModal();
    list.scrollTop = 0;
  };
  dialog.querySelector('.save-close').onclick = () => dialog.close();
  dialog.onclose = () => {
    reading++;
    afterClose();
  };
}
