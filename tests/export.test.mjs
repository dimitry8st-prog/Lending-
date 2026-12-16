import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

test("portal export preserves the local preview and a single protected inquiry", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "psychologist-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const run = (...args) =>
    execFileSync(
      process.execPath,
      ["scripts/export-portal-demo.mjs", dir, ...args],
      { stdio: "pipe" },
    );
  const read = () =>
    readFileSync(join(dir, "templates/demos/psychologist.html"), "utf8");
  run();
  const html = read();
  for (const token of [
    'href="#booking-preview"',
    'id="booking-preview"',
    "data-portfolio-booking",
    '<output aria-live="polite">',
    'type="button" data-demo-confirm',
    "data-demo-confirm",
    "data-demo-time",
    "data-demo-choice",
    "demos/landing.js",
    "portfolio-booking-demo.css",
    "Форма отправляет реальную заявку",
    "{{ render_inquiry_form(form) }}",
    "<script ",
  ]) {
    assert.equal(html.split(token).length, 2, token);
  }
  assert.doesNotMatch(
    html,
    /<form|<script(?! src=)|data-inquiry-panel|chatgpt\.site/,
  );
  assert.throws(() => run(), /--replace/);
  assert.equal(read(), html);
  run("--replace");
  assert.equal(read(), html);
});
