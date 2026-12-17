// Reuse the real menu controls so all studies share save and setup behavior.
export function showStudy(name, villages, chooseStart) {
  const studies = ["sunset", "river", "villages"];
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
