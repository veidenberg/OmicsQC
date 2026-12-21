const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

test("the Run button follows uploads, size limits and removal", () => {
  const handlers = {};
  const inputs = [];
  const run = { disabled: false };
  const assay = { id: "assay", files: [], value: "selected", closest() { return null; } };
  const filename = { value: "links.tsv" };
  const progress = { style: {} };
  const links = {
    id: "feature_links", files: [], value: "selected",
    closest() {
      return { querySelector(selector) { return selector === ".progress-bar" ? progress : filename; } };
    },
    dispatchEvent() { onChange({ target: links }); }
  };
  const clear = { id: "clear_feature_links" };
  const rules = { id: "custom_rules", files: [], value: "selected", closest() { return null; },
    dispatchEvent() { onChange({ target: rules }); } };
  const clearRules = { id: "clear_custom_rules" };
  let onChange;
  let onClick;
  const context = {
    document: {
      addEventListener(name, callback) {
        if (name === "change") onChange = callback;
        if (name === "click") onClick = callback;
      },
      getElementById(id) {
        return { run, assay, feature_links: links, clear_feature_links: clear,
          custom_rules: rules, clear_custom_rules: clearRules }[id];
      }
    },
    Event: class {},
    window: { addEventListener() {} },
    Shiny: {
      addCustomMessageHandler(name, callback) { handlers[name] = callback; },
      setInputValue(name, value) { inputs.push({ name, value }); }
    }
  };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, "../www/upload-limit.js"), "utf8"), context);

  function select(input, size) {
    input.files = [{ size }];
    let stopped = false;
    onChange({ target: input, stopImmediatePropagation() { stopped = true; } });
    const selection = inputs.filter(item => item.name === input.id + "_selection").at(-1).value;
    return { selection, stopped };
  }

  const first = select(assay, 500 * 1024 * 1024);
  assert.equal(first.selection.oversize, false);
  assert.equal(first.stopped, false);
  assert.equal(run.disabled, true);
  handlers["omicsqc-run-button"]({ enabled: true, nonce: first.selection.nonce, links_nonce: null, rules_nonce: null });
  assert.equal(run.disabled, false);

  const next = select(assay, 1);
  handlers["omicsqc-run-button"]({ enabled: true, nonce: first.selection.nonce, links_nonce: null, rules_nonce: null });
  assert.equal(run.disabled, true);
  handlers["omicsqc-run-button"]({ enabled: true, nonce: next.selection.nonce, links_nonce: null, rules_nonce: null });
  assert.equal(run.disabled, false);

  const linking = select(links, 500 * 1024 * 1024);
  assert.equal(linking.selection.selected, true);
  assert.equal(linking.selection.oversize, false);
  handlers["omicsqc-run-button"]({ enabled: true, nonce: next.selection.nonce, links_nonce: null, rules_nonce: null });
  assert.equal(run.disabled, true);
  handlers["omicsqc-run-button"]({
    enabled: true, nonce: next.selection.nonce, links_nonce: linking.selection.nonce, rules_nonce: null
  });
  assert.equal(run.disabled, false);

  const tooLarge = select(links, 500 * 1024 * 1024 + 1);
  assert.equal(tooLarge.selection.oversize, true);
  assert.equal(tooLarge.stopped, false);
  assert.equal(run.disabled, true);
  assert.equal(links.value, "");
  assert.equal(inputs.at(-1).name, "feature_links");
  assert.equal(inputs.at(-1).value, null);

  links.files = [];
  onClick({ target: clear });
  const removed = inputs.filter(item => item.name === "feature_links_selection").at(-1).value;
  assert.equal(removed.selected, false);
  assert.equal(filename.value, "");
  assert.equal(progress.style.visibility, "hidden");
  handlers["omicsqc-run-button"]({
    enabled: true, nonce: next.selection.nonce, links_nonce: removed.nonce, rules_nonce: null
  });
  assert.equal(run.disabled, false);
  select(links, 1);
  assert.equal(progress.style.visibility, "visible");

  const ruleSelection = select(rules, 1024 * 1024);
  assert.equal(ruleSelection.selection.oversize, false);
  handlers["omicsqc-run-button"]({
    enabled: true, nonce: next.selection.nonce, links_nonce: removed.nonce, rules_nonce: null
  });
  assert.equal(run.disabled, true);
  const tooLargeRule = select(rules, 1024 * 1024 + 1);
  assert.equal(tooLargeRule.selection.oversize, true);
  assert.equal(rules.value, "");
  assert.equal(inputs.at(-1).name, "custom_rules");
  rules.files = [];
  onClick({ target: clearRules });
  const removedRules = inputs.filter(item => item.name === "custom_rules_selection").at(-1).value;
  assert.equal(removedRules.selected, false);
  const currentLinks = inputs.filter(item => item.name === "feature_links_selection").at(-1).value;
  handlers["omicsqc-run-button"]({
    enabled: true, nonce: next.selection.nonce, links_nonce: currentLinks.nonce, rules_nonce: removedRules.nonce
  });
  assert.equal(run.disabled, false);

  handlers["omicsqc-disable-upload"](true);
  assert.equal(assay.disabled, true);
  assert.equal(links.disabled, true);
  assert.equal(clear.disabled, true);
  assert.equal(rules.disabled, true);
  assert.equal(clearRules.disabled, true);
  handlers["omicsqc-disable-upload"](false);
  assert.equal(links.disabled, false);
});

test("authentication redirects leave the dashboard frame when embedded", () => {
  const handlers = {};
  const redirects = [];
  const browser = {
    addEventListener() {},
    location: { replace: url => redirects.push(["window", url]) }
  };
  browser.self = browser;
  browser.top = browser;
  const context = {
    document: {
      addEventListener() {}
    },
    window: browser,
    Shiny: { addCustomMessageHandler(name, callback) { handlers[name] = callback; } }
  };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, "../www/upload-limit.js"), "utf8"), context);
  handlers["omicsqc-redirect"]("/login");
  browser.top = { location: { replace: url => redirects.push(["top", url]) } };
  handlers["omicsqc-redirect"]("/login");
  assert.deepEqual(redirects, [["window", "/login"], ["top", "/login"]]);
});
