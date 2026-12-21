const omicsqcSelectionNonces = { assay: null, feature_links: null };
let omicsqcSelectionCounter = 0;

function resetUploadDisplay(input) {
  const container = input.closest(".shiny-input-container");
  const filename = container && container.querySelector('input[type="text"]');
  if (filename) filename.value = "";
  const progress = container && container.querySelector(".progress-bar");
  if (progress) {
    progress.style.width = "0%";
    progress.style.visibility = "hidden";
  }
}

document.addEventListener("change", function (event) {
  const input = event.target;
  if (!(input.id in omicsqcSelectionNonces) || !input.files) return;
  const file = input.files[0];
  if (!file && input.id === "assay") return;

  const oversize = !!file && file.size > 500 * 1024 * 1024;
  const nonce = String(++omicsqcSelectionCounter);
  omicsqcSelectionNonces[input.id] = nonce;
  const run = document.getElementById("run");
  if (run) run.disabled = true;
  Shiny.setInputValue(input.id + "_selection",
    { selected: !!file, oversize: oversize, nonce: nonce }, { priority: "event" });

  if (oversize || !file) {
    input.value = "";
    resetUploadDisplay(input);
    Shiny.setInputValue(input.id, null, { priority: "event" });
  } else {
    const container = input.closest(".shiny-input-container");
    const progress = container && container.querySelector(".progress-bar");
    if (progress) progress.style.visibility = "visible";
  }
}, true);

document.addEventListener("click", function (event) {
  if (event.target.id !== "clear_feature_links") return;
  const input = document.getElementById("feature_links");
  if (!input) return;
  input.value = "";
  input.dispatchEvent(new Event("change", { bubbles: true }));
});

Shiny.addCustomMessageHandler("omicsqc-run-button", function (state) {
  const run = document.getElementById("run");
  if (run) run.disabled = !(state.enabled &&
    state.nonce === omicsqcSelectionNonces.assay &&
    state.links_nonce === omicsqcSelectionNonces.feature_links);
});

Shiny.addCustomMessageHandler("omicsqc-redirect", function (url) {
  const target = document.documentElement.classList.contains("cvdlink-embedded") ? window.top : window;
  target.location.replace(url);
});

Shiny.addCustomMessageHandler("omicsqc-disable-upload", function (disabled) {
  for (const id of ["assay", "feature_links", "clear_feature_links"]) {
    const input = document.getElementById(id);
    if (input) input.disabled = disabled;
  }
});

let omicsqcCookieName = null;
Shiny.addCustomMessageHandler("omicsqc-session-cookie", function (cookie) {
  omicsqcCookieName = cookie.name;
  document.cookie = cookie.name + "=" + cookie.value + "; Path=/; SameSite=Strict";
});

window.addEventListener("pagehide", function () {
  if (omicsqcCookieName) {
    document.cookie = omicsqcCookieName + "=; Path=/; Max-Age=0; SameSite=Strict";
  }
});
