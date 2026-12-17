import {installAccessibility, reducedMotion} from './accessibility.js';

// Reuse the real menu controls so all studies share save and setup behavior.
export function showStudy(name, villages, chooseStart) {
  let applyMotion;
  installAccessibility({onChange: () => applyMotion?.()});
  const studies = ["sunset", "river", "villages", "live"];
  // Only explicit design previews show the comparison controls.
  if (!studies.includes(name)) {
    applyMotion = installPanorama();
    return;
  }
  document.body.dataset.study = name;

  const actions = document.querySelector(".menu-actions");
  if (name === "sunset" || name === "villages") {
    document.querySelector(".brand h1").replaceChildren("Solar", document.createElement("br"), "Friends");
  }
  const story = actions.querySelector('[data-start="story"]');
  const nav = document.createElement("nav");
  nav.setAttribute("aria-label", "Menu designs");
  for (const study of studies) {
    const link = document.createElement("a");
    const url = new URL(location.href);
    url.searchParams.set("menu", study);
    link.href = url;
    link.textContent = study;
    if (study === name) link.setAttribute("aria-current", "page");
    nav.append(link);
  }
  document.body.append(nav);

  if (name === "live") {
    applyMotion = installPanorama();
    return;
  }
  if (name === "river") {
    actions.before(document.querySelector(".art"));
  }
  if (name !== "villages") return;

  const gallery = document.createElement("section");
  gallery.className = "gallery";
  gallery.setAttribute("aria-label", "Established ecovillages");
  gallery.innerHTML = `
    <img alt="">
    <div>
      <button aria-label="Previous village">←</button>
      <button class="visit" aria-live="polite"></button>
      <button aria-label="Next village">→</button>
    </div>`;
  const [prev, visit, next] = gallery.querySelectorAll("button");
  prev.hidden = next.hidden = villages.length < 2;
  let index = 0;
  function show(offset) {
    index = (index + offset + villages.length) % villages.length;
    const village = villages[index];
    gallery.querySelector("img").src = "./ecovillages/" + village.id + ".jpg";
    visit.textContent = "Settle in " + village.name;
  }
  prev.onclick = () => show(-1);
  next.onclick = () => show(1);
  visit.onclick = () => {
    story.click();
    chooseStart(villages[index]);
  };
  show(0);
  nav.before(gallery);
}

function installPanorama() {
  const scene = document.createElement("iframe");
  scene.className = "panorama";
  scene.loading = "lazy";
  scene.tabIndex = -1;
  scene.inert = true;
  scene.setAttribute("aria-hidden", "true");
  const toggle = document.createElement("button");
  toggle.className = "motion";
  let preference = reducedMotion(), still = preference;
  function update() {
    toggle.textContent = still ? "▶  Play scene" : "Ⅱ  Pause scene";
    scene.toggleAttribute("data-still", still || !!document.querySelector("dialog[open]"));
    if (!still && !scene.hasAttribute("src")) scene.src = "./?menu-preview";
  }
  toggle.onclick = () => {
    still = !still;
    update();
  };
  document.body.prepend(scene);
  document.body.append(toggle);
  new MutationObserver(update).observe(document.body, {
    attributes: true, subtree: true, attributeFilter: ["open"],
  });
  update();
  return () => {
    if (preference === reducedMotion()) return;
    preference = still = reducedMotion();
    update();
  };
}
