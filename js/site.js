const $ = (selector) => document.querySelector(selector);
const all = (selector) => [...document.querySelectorAll(selector)];
const screenEl = $(".screen");
const panel = $(".window");
const pages = $(".pages");
const compact = matchMedia("(max-width:850px),(max-height:570px)");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const sections = all("section");
const featured = all("#projects details[id]");
let lastFocus, current, transition;
function preview(isPreview) {
  screenEl.querySelectorAll("a").forEach((link) => {
    link.tabIndex = isPreview ? -1 : 0;
  });
}
preview(true);

document.documentElement.classList.add("js");

const phone = matchMedia("(max-width:640px) and (orientation:portrait)");
const scene = $(".scene");
const sound = $(".sound");
const effects = new Map();
for (const name of ["kick", "quick", "mug", "duck", "photos", "click"]) {
  effects.set(name, new Audio(`sounds/${name}.mp3`));
}

function setSound(enabled) {
  sound.setAttribute("aria-pressed", String(enabled));
  sound.title = enabled ? "Mute sound effects" : "Unmute sound effects";
  if (!enabled) for (const clip of effects.values()) clip.pause();
}

function playEffect(name) {
  if (sound.getAttribute("aria-pressed") !== "true") return;
  const clip = effects.get(name);
  clip.currentTime = 0;
  // A browser can deny playback without affecting the desk controls.
  clip.play().catch(() => {});
}

try {
  setSound(localStorage.getItem("desk-muted") !== "true");
} catch {
  // Storage is optional. The switch still works for the current visit.
}
sound.onclick = () => {
  const enabled = sound.getAttribute("aria-pressed") !== "true";
  setSound(enabled);
  if (enabled) playEffect("click");
  try {
    localStorage.setItem("desk-muted", String(!enabled));
  } catch {
    // Private browsing may limit storage.
  }
};

scene.addEventListener("click", (event) => {
  const target = event.target.closest("a,button");
  if (!target || target.matches(".ball")) return;
  if (target.matches(".duck")) playEffect("duck");
  else if (target.matches(".mug")) playEffect("mug");
  else if (target.matches(".prints")) playEffect("photos");
  else playEffect("click");
});

const ball = $(".ball");
const deskStatus = $(".desk-status");
const kickAnimations = [];
const screenMenus = all(".screen [role=navigation], .screen nav");
function stopKick() {
  if (!kickAnimations.length) return;
  for (const animation of kickAnimations) animation.cancel();
  kickAnimations.length = 0;
  effects.get("kick").pause();
  effects.get("quick").pause();
  for (const menu of screenMenus) menu.inert = false;
  ball.removeAttribute("aria-disabled");
  deskStatus.textContent = "Laptop ready.";
}

// The 4 × 4 sheet covers one 72° rotation between matching pentagons.
function kickBall() {
  if (kickAnimations.length) return;
  for (const menu of screenMenus) menu.inert = true;
  ball.setAttribute("aria-disabled", "true");
  deskStatus.textContent = "The ball cracks the screen. The laptop is restarting.";
  function play(element, frames, duration, delay = 0, fill = "none") {
    const animation = element.animate(frames, { duration, delay, fill });
    kickAnimations.push(animation);
    return animation;
  }

  const still = reduced.matches;
  // Each mix has its own impact and startup cues, played in one user gesture.
  playEffect(still ? "quick" : "kick");
  const hit = still ? 0 : 450;
  if (!still) {
    const sphere = ball.querySelector("i");
    const flight = [];
    const spin = [];
    // Distances in hundredths of the scene width. The impact is at 43% × 54% of the LCD.
    for (let ms = 0; ms <= 1500; ms += 10) {
      const t = Math.min(ms / hit, 1);
      const back = Math.max(0, Math.min((ms - hit - 40) / 680, 1));
      const bounce = Math.max(0, (ms - 1170) / 330);
      const x = 34 * t - 31 * back - 3 * bounce;
      const y = -11.38 * (t - back) - 23 * t * (1 - t) - 15 * back * (1 - back) - 7 * bounce * (1 - bounce);
      const squash = Math.max(0, 1 - Math.abs(ms - hit - 20) / 40);
      const scale = 1 - 0.24 * (t - back);
      flight.push({
        transform: `translate(${x}cqw, ${y}cqw) scale(${scale - 0.045 * squash}, ${scale + 0.035 * squash})`,
      });
      const frame = Math.round(32 * t - 26 * back - 6 * bounce) % 16;
      spin.push({
        backgroundPosition: `${((frame % 4) * 100) / 3}% ${(Math.floor(frame / 4) * 100) / 3}%`,
        easing: "steps(1, end)",
      });
    }
    play(sphere, flight, 1500);
    play(sphere, spin, 1500);
    play(
      $(".ball-shadow"),
      [
        { opacity: 1 },
        { opacity: 0, offset: 0.08 },
        { opacity: 0, offset: 0.65 },
        { opacity: 0.85, offset: 0.78 },
        { opacity: 0.4, offset: 0.89 },
        { opacity: 1 },
      ],
      1500,
    );
    for (const layer of [$(".mac-art"), screenEl]) {
      play(layer, { translate: ["0", "0.24cqw 0.1cqw", "-0.13cqw", "0.05cqw", "0"] }, 210, hit);
    }
  }

  const off = hit + (still ? 430 : 1100);
  const boot = off + (still ? 260 : 730);
  const load = still ? 600 : 1880;
  const cracks = $(".cracks");
  play(cracks, { opacity: [1, 1] }, off - hit + 220, hit);
  if (!still) {
    // The first breaks run out from under the ball, then finer branches follow.
    const spread = { clipPath: ["circle(7% at 43% 54%)", "circle(83% at 43% 54%)"] };
    play(cracks, spread, 280, hit);
    play(cracks.firstElementChild, spread, 360, hit + 80, "backwards");
    play(cracks, { backgroundColor: ["#06132a00", "#06132a33", "#06132a80"] }, off - hit - 280, hit + 280, "forwards");
  }
  play($(".startup"), { opacity: [0, 1] }, 150, boot, "both");
  play($(".startup b"), { scale: ["0 1", ".35 1", ".52 1", ".54 1", ".9 1", "1 1"] }, load, boot, "forwards");
  const duration = boot + load + 360 - off;
  const restart = play(
    $(".restart"),
    [
      { opacity: 0 },
      { opacity: 1, offset: 200 / duration },
      { opacity: 1, offset: 1 - 250 / duration },
      { opacity: 0 },
    ],
    duration,
    off,
  );
  restart.onfinish = stopKick;
}
ball.onclick = kickBall;
reduced.addEventListener("change", stopKick);

// A shared URL keeps the chosen preview across browsers. Bare links adapt to the viewport.
function updateDevice() {
  stopKick();
  const choice = new URLSearchParams(location.search).get("device");
  const device = ["mac", "phone"].includes(choice) ? choice : phone.matches ? "phone" : "mac";
  document.body.dataset.device = device;
  for (const button of all("[data-view]"))
    button.setAttribute("aria-pressed", button.dataset.view === device);
}
for (const button of all("[data-view]"))
  button.onclick = () => {
    playEffect("click");
    const url = new URL(location.href);
    url.searchParams.set("device", button.dataset.view);
    history.replaceState(null, "", url);
    updateDevice();
  };
phone.addEventListener("change", updateDevice);
window.addEventListener("popstate", updateDevice);
updateDevice();

function tilt(x = 0, y = 0) {
  scene.style.setProperty("--x", x.toFixed(3));
  scene.style.setProperty("--y", y.toFixed(3));
}
let frame;
function resetTilt() {
  cancelAnimationFrame(frame);
  tilt();
}
document.addEventListener(
  "pointermove",
  (event) => {
    if (current !== "home" || reduced.matches) return;
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() =>
      tilt((2 * event.clientX) / innerWidth - 1, (2 * event.clientY) / innerHeight - 1),
    );
  },
  { passive: true },
);
document.documentElement.addEventListener("pointerleave", resetTilt);
document.addEventListener("pointerup", (event) => {
  if (event.pointerType === "touch") resetTilt();
});
window.addEventListener("blur", resetTilt);
reduced.addEventListener("change", resetTilt);

for (const project of featured.slice(0, 3)) {
  const link = document.createElement("a");
  link.href = "#" + project.id;
  link.append(...Array.from(project.querySelector("summary").children, (item) => item.cloneNode(true)));
  $(".selected").append(link);
}

function updateTime() {
  const clock = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Chicago",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date());
  $(".location time").textContent = clock;
  $(".bar time").textContent = clock.split(/\s/)[0];
}
updateTime();
setInterval(updateTime, 15000);

function menu(open) {
  panel.classList.toggle("menu-open", open);
  $(".toggle").setAttribute("aria-expanded", open);
}
$(".toggle").onclick = () => menu(!panel.classList.contains("menu-open"));
pages.addEventListener("pointerdown", () => menu(false));
panel.addEventListener("focusout", (event) => {
  if (!panel.contains(event.relatedTarget)) menu(false);
});

function position(x = 0, y = 0) {
  panel.style.setProperty("--x", x + "px");
  panel.style.setProperty("--y", y + "px");
}
const titlebar = $(".titlebar");
titlebar.onpointerdown = (event) => {
  if (
    compact.matches ||
    event.target.closest("a,button") ||
    panel.classList.contains("full") ||
    event.button !== 0
  )
    return;
  titlebar.setPointerCapture(event.pointerId);
  const rect = panel.getBoundingClientRect();
  const offsetX = event.clientX - rect.x,
    offsetY = event.clientY - rect.y;
  titlebar.onpointermove = (move) => {
    const x = Math.max(0, Math.min(innerWidth - rect.width, move.clientX - offsetX));
    const y = Math.max(36, Math.min(innerHeight - rect.height - 82, move.clientY - offsetY));
    position(x - (innerWidth - rect.width) / 2, y - (innerHeight - rect.height) / 2 + 24);
  };
};
titlebar.onlostpointercapture = () => {
  titlebar.onpointermove = null;
};
window.addEventListener("resize", () => position());
$(".lights button").onclick = (event) => {
  position();
  const label = panel.classList.toggle("full") ? "Restore" : "Maximize";
  event.currentTarget.setAttribute("aria-label", label);
  event.currentTarget.title = label;
  $(".shortcuts").inert = panel.classList.contains("full") || innerWidth < 1100;
};

// Animate the actual live screen from the measured laptop or phone bounds.
function launch(animate) {
  transition?.cancel();
  lastFocus = document.activeElement;
  const rect = screenEl.getBoundingClientRect();
  resetTilt();
  document.body.append(screenEl);
  document.body.classList.add("running");
  $(".landing").inert = true;
  preview(false);
  if (animate && !reduced.matches) {
    const start =
      "translate(" +
      rect.x +
      "px," +
      rect.y +
      "px) scale(" +
      rect.width / innerWidth +
      "," +
      rect.height / innerHeight +
      ")";
    transition = screenEl.animate([{ transform: start }, { transform: "none" }], {
      duration: 540,
      easing: "cubic-bezier(.65,0,.22,1)",
    });
    $(".landing").animate(
      [
        { visibility: "visible", opacity: 1 },
        { visibility: "visible", opacity: 0 },
      ],
      { duration: 500 },
    );
  }
}

function route() {
  stopKick();
  const hash = location.hash.slice(1);
  const detail = featured.find((item) => item.id === hash);
  const id = detail ? "projects" : hash === "now" ? "about" : hash;
  const page = sections.find((item) => item.id === id);
  const running = document.body.classList.contains("running");
  const entering = !running && current !== undefined;
  menu(false);
  panel.hidden = !page;
  if (id === "desktop") screenEl.setAttribute("role", "main");
  else screenEl.removeAttribute("role");
  sections.forEach((section) => {
    section.hidden = section !== page;
  });
  if (!page && id !== "desktop") {
    if (running) {
      transition?.cancel();
      $(".shortcuts").inert = false;
      preview(true);
      $(".scene").append(screenEl);
      document.body.classList.remove("running");
      $(".landing").inert = false;
      if (!reduced.matches) {
        const rect = screenEl.getBoundingClientRect();
        const expanded = "scale(" + innerWidth / rect.width + "," + innerHeight / rect.height + ")";
        transition = screenEl.animate([{ transform: expanded }, { transform: "none" }], {
          duration: 360,
          easing: "cubic-bezier(.24,.8,.25,1)",
        });
      }
      (lastFocus?.matches("a,button") && !screenEl.contains(lastFocus) ? lastFocus : $(".laptop")).focus({
        preventScroll: true,
      });
      position();
    }
    current = "home";
    document.title = "Anushil Adhikari · Software Engineer";
    return;
  }
  if (!running) launch(entering);
  all("aside a, .dock a").forEach((link) => {
    if (link.hash === "#" + id) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  });
  current = id;
  const title = page?.getAttribute("aria-label") || "Desktop";
  document.title = title + " · Anushil Adhikari";
  $(".titlebar strong").textContent = title;
  const shortcuts = $(".shortcuts");
  // A covered folder must never receive keyboard focus behind the window.
  shortcuts.inert = !!page && (panel.classList.contains("full") || innerWidth < 1100);
  if (!page) {
    $(".shortcuts a").focus({ preventScroll: true });
    return;
  }
  if (entering && !reduced.matches) {
    panel.animate(
      [
        { opacity: 0, scale: ".97" },
        { opacity: 1, scale: "1" },
      ],
      { duration: 250, delay: 370, fill: "backwards", easing: "ease-out" },
    );
  }
  if (id === "projects") {
    featured.forEach((item) => {
      item.open = item === detail;
    });
  }
  page.tabIndex = -1;
  (detail ? detail.querySelector("summary") : page).focus({ preventScroll: true });
  pages.scrollTop = detail ? detail.offsetTop - pages.offsetTop - 12 : 0;
}
window.addEventListener("hashchange", route);
document.addEventListener("click", (event) => {
  const link = event.target.closest("a");
  if (link && link.hash && link.hash === location.hash) route();
});
document.addEventListener("keydown", (event) => {
  if (event.key !== "Escape") return;
  stopKick();
  if (current !== "home") {
    if (panel.classList.contains("menu-open")) {
      menu(false);
      $(".toggle").focus();
    } else location.hash = "home";
  }
});
window.addEventListener(
  "wheel",
  (event) => {
    if (current === "home" && !viewer.open && !event.ctrlKey && event.deltaY > 12) location.hash = "about";
  },
  { passive: true },
);
route();

featured.forEach((item) =>
  item.addEventListener("toggle", () => {
    if (current === "projects") {
      if (item.open) pages.scrollTop = item.offsetTop - pages.offsetTop - 12;
      const hash = featured.find((project) => project.open)?.id || "projects";
      if (location.hash !== "#" + hash) history.replaceState(null, "", "#" + hash);
    }
  }),
);
// Illustrative, offline examples. No account or customer data is used here.
$("#period").onchange = (event) => {
  const period = event.target;
  const amounts = [
    [360, 180, 100],
    [275, 420, 75],
    [310, 85, 140],
  ][period.selectedIndex];
  all("meter").forEach((bar, i) => {
    bar.value = amounts[i];
    bar.nextElementSibling.textContent = "$" + amounts[i];
  });
  period.nextElementSibling.textContent = "$" + amounts.reduce((a, b) => a + b) + " in " + period.value;
};
const viewer = $("#prints-view");
$(".prints").onclick = () => {
  if (!viewer.querySelector("img")) {
    for (const image of all(".prints img")) viewer.querySelector("div").append(image.cloneNode());
  }
  viewer.showModal();
};
viewer.onclick = (event) => {
  if (event.target === viewer) viewer.close();
};

const contact = $("#contactForm");
const statusLine = $("#formStatus");
const send = contact.querySelector("button");

contact.addEventListener("input", (event) => {
  event.target.setCustomValidity("");
  statusLine.textContent = "";
});
contact.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (send.disabled) return;
  const fields = [...contact.querySelectorAll("input,textarea")];
  for (const field of fields) {
    field.value = field.value.trim();
    if (field.required && field.value.length < field.minLength) {
      field.setCustomValidity("Enter at least " + field.minLength + " characters.");
    }
  }
  if (!contact.reportValidity()) return;

  const data = new FormData(contact);
  if (!data.get("_subject")) data.delete("_subject");
  send.disabled = true;
  fields.forEach((field) => (field.readOnly = true));
  statusLine.classList.remove("error");
  statusLine.textContent = "Sending…";
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20000);
  try {
    const response = await fetch(contact.action, {
      method: "POST",
      body: data,
      headers: { Accept: "application/json" },
      signal: controller.signal,
    });
    if (!response.ok || response.redirected) throw new Error("Submission unconfirmed");
    contact.reset();
    statusLine.textContent = "Thanks for reaching out. Your message was sent.";
  } catch {
    statusLine.classList.add("error");
    statusLine.textContent =
      "Delivery unconfirmed. Your message is still here. You can email me directly using the link above.";
  } finally {
    clearTimeout(timer);
    send.disabled = false;
    fields.forEach((field) => (field.readOnly = false));
    if (current === "contact") statusLine.scrollIntoView({ block: "nearest" });
  }
});

// This is a local command palette. Input is only ever displayed as text.
const responses = new Map([
  [
    "whoami",
    "Hi, I’m Anushil! I’m a software tester at General Motors. I write Python tests for over-the-air vehicle updates. Great to meet you!",
  ],
  ["duck", "Quack. What’s the smallest input that still breaks it?"],
  ["help", "Try whoami, projects, skills, skills databases, duck or clear."],
]);
// Keep Terminal in sync with the Projects and Skills windows.
const projects = featured.map((project) => ({
  key: project.id,
  label: project.querySelector("summary span").firstChild.textContent.trim(),
  description: project.querySelector("article p").textContent.trim(),
}));
const skills = all("#stack [data-topic]").map((group) => ({
  key: group.dataset.topic,
  label: group.textContent,
  description: group.nextElementSibling.textContent,
}));
const skillAliases = new Map([
  ["db", "databases"],
  ["database", "databases"],
  ["devops", "cloud"],
  ["automation", "testing"],
  ["ml", "data"],
]);
const topics = $(".topics");
const result = $("#topic-result");
function browse(kind, query) {
  const isProject = kind === "project";
  const items = isProject ? projects : skills;
  const key = isProject ? query : skillAliases.get(query) || query;
  const selected = items.find((item) => item.key === key || item.label.toLowerCase() === key);
  topics.setAttribute("aria-label", isProject ? "Browse projects" : "Browse skills");
  topics.replaceChildren();
  for (const item of items) {
    const button = document.createElement("button");
    button.textContent = item.label;
    button.dataset.topic = item.key;
    button.onclick = () => select(item);
    topics.append(button);
  }
  topics.hidden = false;
  select(selected);

  function select(item) {
    for (const button of topics.children)
      button.setAttribute("aria-pressed", button.dataset.topic === item?.key);
    result.textContent = item ? item.description : isProject
      ? "Choose a project or type project atlas."
      : "Choose a category or type skills databases.";
    pages.scrollTop = pages.scrollHeight;
  }
}
function run(command) {
  topics.hidden = true;
  result.textContent = "";
  const log = $(".log");
  if (command === "clear") log.replaceChildren();
  else if (command) {
    const line = document.createElement("b");
    line.textContent = "anushil ~ % " + command;
    log.append(line, "\n");
    const match = command.match(/^(project|skill)s?(?:\s+(.+))?$/);
    if (match) browse(match[1], match[2]);
    else log.append((responses.get(command) || responses.get("help")) + "\n\n");
  }
  $("#command").value = "";
  pages.scrollTop = pages.scrollHeight;
}
$(".commands").onclick = (event) => {
  if (event.target.matches("button")) run(event.target.textContent);
};
$("#terminal form").onsubmit = (event) => {
  event.preventDefault();
  run($("#command").value.trim().toLowerCase());
};
