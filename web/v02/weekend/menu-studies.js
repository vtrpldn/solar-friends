// Reuse the real menu controls so all studies share save and setup behavior.
export function showStudy(name, villages, chooseStart) {
  const studies = ["sunset", "river", "villages", "live"];
  if (!studies.includes(name)) return;

  const sheet = document.createElement("link");
  sheet.rel = "stylesheet";
  sheet.href = "./menu-studies.css";
  document.head.append(sheet);
  document.body.dataset.study = name;

  const actions = document.querySelector(".menu-actions");
  actions.append(document.querySelector("#saved-villages"));
  const story = actions.querySelector('[data-start="story"]');
  const sandbox = actions.querySelector('[data-start="sandbox"]');
  story.querySelector("span").textContent = "Start fresh or join an ecovillage";
  sandbox.querySelector("span").textContent = "Build with unlimited supplies";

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
    document.querySelector(".brand br").replaceWith(" ");
    installPanorama();
    return;
  }
  if (name === "river") {
    document.querySelector(".brand br").replaceWith(" ");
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
  scene.tabIndex = -1;
  scene.inert = true;
  scene.setAttribute("aria-hidden", "true");
  const toggle = document.createElement("button");
  toggle.className = "motion";
  let still = matchMedia("(prefers-reduced-motion: reduce)").matches;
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
}
