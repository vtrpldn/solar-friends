import {saveSlots} from './save-slots.js';
import {restore} from './simulation.js';
import {calendar} from './weather.js';
import {registerWorld, settingsFor} from './world-settings.js';

const modeName = mode => mode === 'sandbox' ? 'Sandbox' : 'Story';
function details(save) {
  let day;
  try { day = calendar(JSON.parse(save.data).time).absoluteDay + 1; } catch {}
  const played = save.updated && new Date(save.updated).toLocaleString(undefined, {dateStyle:'medium',timeStyle:'short'});
  return [Number.isFinite(day) && 'Day ' + day, played && 'Last played ' + played].filter(Boolean).join(' · ');
}

function download(save) {
  const url = URL.createObjectURL(new Blob([save.data], {type:'application/json'}));
  const link = document.createElement('a');
  link.href = url;
  link.download = (save.name || modeName(save.mode) + ' autosave') + '.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function installSaveDialog(button, {
  current, beforeOpen = () => {}, afterClose = () => {}, onSaved = () => {}, beforeNavigate = () => {},
} = {}) {
  const slots = saveSlots(localStorage);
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
    <button type="button" class="save-close">Back</button>`;
  const prompt = document.createElement('dialog');
  prompt.className = 'save-replace';
  prompt.setAttribute('aria-labelledby', 'save-replace-title');
  prompt.innerHTML = `
    <h2 id="save-replace-title">Keep your current progress?</h2>
    <p></p>
    <div class="dialog-actions">
      <button autofocus data-decision="cancel">Cancel</button>
      <button data-decision="replace">Replace</button>
      <button data-decision="copy" class="primary-action">Save a copy and load</button>
    </div>`;
  const style = document.createElement('style');
  style.textContent = `
    .village-saves { width: min(740px, 90vw); max-width: none; max-height: 90vh; padding: 24px; }
    .village-saves[open] { display: flex; flex-direction: column; }
    .village-saves > p { margin: 0 0 12px; }
    .village-saves [role=status]:empty { display: none; }
    .village-saves [role=status] { font-weight: 600; color: #75411d; }
    .village-saves button, .save-replace button { margin: 0; font-size: 14px; flex: none; }
    .village-saves .save-close { align-self: start; margin-top: 14px; }
    .village-saves .save-list { overflow: auto; padding: 6px; }
    .village-saves h3 { font-size: 17px; margin: 0 0 6px; }
    .village-saves article + h3 { margin-top: 20px; }
    .village-saves article, .save-current { display: flex; gap: 10px; flex-wrap: wrap; align-items: center; }
    .village-saves article { border-top: 1px solid #cbb88b; padding: 12px 0; }
    .village-saves article[data-autosave] { background: #eaf0d5; border-radius: 12px; padding: 14px; border: 0; margin-top: 7px; }
    .village-saves article[data-damaged] { background: #f5e2c4; }
    .village-saves article > div { flex: 1; min-width: 180px; overflow-wrap: anywhere; }
    .village-saves article small { display: block; margin-top: 3px; font: inherit; font-size: 13px; letter-spacing: normal; color: #536041; }
    .village-saves article .save-tools { display: flex; flex: 0 0 100%; flex-wrap: wrap; gap: 8px; }
    .village-saves input { min-width: 0; background: #fffdf0; border: 1px solid #aa986d; border-radius: 8px; padding: 8px 10px; }
    .village-saves article input { width: 100%; }
    .village-saves .save-current { margin-bottom: 14px; align-items: end; }
    .village-saves .save-current label { display: grid; flex: 1; gap: 5px; }
    .save-replace { max-width: 500px; }
    .save-replace p { overflow-wrap: anywhere; }
  `;
  document.head.append(style);
  document.body.append(dialog, prompt);
  const form = dialog.querySelector('form'), status = dialog.querySelector('[role=status]');
  const list = dialog.querySelector('.save-list');
  let unsaved = false;

  // Do not navigate away from newer, in-memory progress after a failed write.
  function checkProgress() {
    if (unsaved) throw Error('Current progress could not autosave. Save a named copy before loading another village.');
  }

  function attempt(action) {
    try { action(); }
    catch (error) {
      status.textContent = error.name === 'QuotaExceededError'
        ? 'Browser storage is full. Your current save is intact. Export it before freeing space.'
        : error.message || 'Could not save. Check browser storage and try again.';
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
  function valid(save) {
    // restore() registers terrain by seed. Inspecting a save must not change
    // the open game's terrain if two villages share a map seed.
    const seed = current && JSON.parse(current().data).landSeed;
    const settings = current && settingsFor(seed);
    try {
      const state = restore(save.data);
      return !!state && (state.mode || 'story') === save.mode;
    } finally {
      if (current) registerWorld(seed, settings);
    }
  }

  function load(slot, previous = false) {
    checkProgress();
    const source = previous ? slot.previous : slot.data;
    if (!valid({...slot, data:source}))
      throw Error('This save could not be loaded. Your progress is intact. You can still export the save.');
    const old = slots.current(slot.mode);
    const proceed = decision => {
      const options = {decision, expected: old?.data ?? null, source};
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
        if (current?.().mode === mode) dialog.close();
        else navigate(mode);
      }));
    } else {
      article.dataset.damaged = '';
      article.querySelector('small').textContent = 'Cannot load this autosave. Export it to keep a copy.';
    }
    article.append(control('Export save', () => download(save)));
  }
  function named(slot) {
    const article = row(slot.name, modeName(slot.mode) + ' · ' + details(slot));
    const input = document.createElement('input');
    input.value = slot.name;
    input.maxLength = 60;
    input.setAttribute('aria-label', 'Rename ' + slot.name);
    article.querySelector('strong').replaceWith(input);
    article.append(control('Rename', () => {
      slots.rename(slot.id, input.value);
      render();
    }), control('Load', () => load(slot)));
    const tools = document.createElement('div');
    tools.className = 'save-tools';
    if (slot.previous) tools.append(control('Load previous save', () => load(slot, true)));
    tools.append(control('Export save', () => download(slot)), control('Delete', () => {
      const active = slots.active(slot.mode) === slot.id;
      const note = active ? ' The current autosave will stay unnamed.' : '';
      if (!confirm('Delete “' + slot.name + '” and its recovery copy?' + note + ' This cannot be undone.')) return;
      slots.remove(slot.id);
      if (active && current?.().mode === slot.mode) onSaved({id:null});
      render();
    }));
    article.append(tools);
  }
  function render() {
    list.replaceChildren();
    if (unsaved) {
      const rowNow = row('Unsaved changes', 'Save a named copy before leaving. You can also export the running village.');
      rowNow.dataset.damaged = '';
      rowNow.append(control('Export current progress', () => download(current())));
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
      onSaved(slots.create(form.querySelector('input').value, value.mode, value.data));
      unsaved = false;
      form.reset();
      status.textContent = 'Village saved. Progress now autosaves to this slot.';
      render();
    });
  };
  button.onclick = () => {
    unsaved = beforeOpen() === false;
    status.textContent = '';
    attempt(render);
    dialog.showModal();
    list.scrollTop = 0;
  };
  dialog.querySelector('.save-close').onclick = () => dialog.close();
  dialog.onclose = afterClose;
}
