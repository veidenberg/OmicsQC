const omicsqcSelectionNonces = { assay: null, feature_links: null, custom_rules: null };
const omicsqcUploadLimits = { assay: 500, feature_links: 500, custom_rules: 1 };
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

  const oversize = !!file && file.size > omicsqcUploadLimits[input.id] * 1024 * 1024;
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
  const inputId = { clear_feature_links: "feature_links", clear_custom_rules: "custom_rules" }[event.target.id];
  if (!inputId) return;
  const input = document.getElementById(inputId);
  if (!input) return;
  input.value = "";
  input.dispatchEvent(new Event("change", { bubbles: true }));
});

Shiny.addCustomMessageHandler("omicsqc-run-button", function (state) {
  const run = document.getElementById("run");
  if (run) run.disabled = !(state.enabled &&
    state.nonce === omicsqcSelectionNonces.assay &&
    state.links_nonce === omicsqcSelectionNonces.feature_links &&
    state.rules_nonce === omicsqcSelectionNonces.custom_rules);
});

Shiny.addCustomMessageHandler("omicsqc-redirect", function (url) {
  const target = window.self !== window.top ? window.top : window;
  target.location.replace(url);
});

Shiny.addCustomMessageHandler("omicsqc-disable-upload", function (disabled) {
  for (const id of ["assay", "feature_links", "clear_feature_links", "custom_rules", "clear_custom_rules"]) {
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
