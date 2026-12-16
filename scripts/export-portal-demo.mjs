import { mkdir, readFile, writeFile, copyFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import worker from "../dist/server/index.js";

if (!process.argv[2] || process.argv[2].startsWith("-"))
  throw new Error("Specify an export directory");
const destination = resolve(process.argv[2]);
const template = resolve(destination, "templates/demos/psychologist.html");
const assets = resolve(destination, "static/demos/psychologist");
if (
  [
    template,
    ...["style.css", "cover.webp", "favicon.svg"].map((file) =>
      resolve(assets, file),
    ),
  ].some((path) => existsSync(path)) &&
  process.argv[3] !== "--replace"
) {
  throw new Error(
    "Review a fresh export before using --replace in an isolated checkout",
  );
}
const response = await worker.fetch(
  new Request("https://example.com/", { headers: { accept: "text/html" } }),
  { ASSETS: { fetch: async () => new Response("Not found", { status: 404 }) } },
  { waitUntil() {}, passThroughOnException() {} },
);
if (response.status !== 200)
  throw new Error("Cannot export the production page");
let html = await response.text();
const cssHref = html.match(/<link rel="stylesheet" href="([^"]+)"/)?.[1];
if (!cssHref) throw new Error("Production stylesheet is missing");
const css = await readFile(resolve("dist/client", cssHref.slice(1)), "utf8");
html = html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, "");
html = html.replace(/<link\b[^>]*>/g, (tag) =>
  /rel="(stylesheet|modulepreload|preload)"/.test(tag) ? "" : tag,
);
html = html.replace(
  "</head>",
  '<link rel="stylesheet" href="/static/demos/psychologist/style.css"><link rel="icon" href="/static/demos/psychologist/favicon.svg"></head>',
);
html = html.replaceAll(
  "/images/psychologist-landing-cover.webp",
  "/static/demos/psychologist/cover.webp",
);
const preview = (
  await readFile(new URL("./booking-preview.html", import.meta.url), "utf8")
)
  .trim()
  .replace(/>\n</g, "><");
function insertOnce(marker, replacement) {
  if (html.split(marker).length !== 2)
    throw new Error("Unexpected portal markup: " + marker);
  html = html.replace(marker, () => replacement);
}
insertOnce(
  "</head>",
  `<link rel="stylesheet" href="{{ url_for('static', filename='css/portfolio-booking-demo.css') }}"></head>`,
);
insertOnce(
  '<a class="button" href="#contact">Посмотреть пример записи</a>',
  '<a class="button" href="#booking-preview">Попробовать демо записи</a><a class="text-link" href="#contact">Обсудить адаптацию сайта</a>',
);
const contact = '<section class="contact" id="contact">';
insertOnce(contact, preview + contact);
insertOnce(
  "</body>",
  `<script src="{{ url_for('static', filename='demos/landing.js') }}" defer></script></body>`,
);
html = html.replace(
  /<div class="inquiry-panel" data-inquiry-panel="true">[\s\S]*?<\/div>/,
  '<div class="inquiry-panel"><h3>Обсудить адаптацию</h3><p>Форма отправляет реальную заявку на разработку сайта. Это не запись к психологу. Не указывайте сведения о здоровье.</p>{{ render_inquiry_form(form) }}</div>',
);
html = '{% from "macros/form.html" import render_inquiry_form %}\n' + html;
for (const token of [
  "{{ render_inquiry_form(form) }}",
  'id="booking-preview"',
  "data-portfolio-booking",
  '<output aria-live="polite">',
  'type="button" data-demo-confirm',
  "data-demo-confirm",
  "data-demo-choice",
  "data-demo-time",
  "<script ",
]) {
  if (html.split(token).length !== 2)
    throw new Error("Portal contract mismatch: " + token);
}
if (/<form\b|data-inquiry-panel|chatgpt\.site/.test(html))
  throw new Error("Unexpected standalone content");
await mkdir(resolve(destination, "templates/demos"), { recursive: true });
await mkdir(resolve(destination, "static/demos/psychologist"), {
  recursive: true,
});
await writeFile(
  resolve(destination, "static/demos/psychologist/style.css"),
  css +
    "\n.contact .form{width:100%;display:grid;gap:18px;margin:0;padding:0;box-shadow:none}.contact .form-row{display:grid;gap:18px}.contact .field label{display:block}.contact textarea{width:100%;min-height:120px;margin-top:7px;padding:14px;border:1px solid #d9ded8;border-radius:9px;font:16px Arial}.contact .hp{display:none}.contact .btn{display:inline-flex;justify-content:center;border:0;border-radius:99px;background:#587064;color:#fff;padding:16px 27px;cursor:pointer;font:700 16px Arial}.contact .error{color:#a12626;font-size:14px}.contact .consent a{text-decoration:underline}.contact .form p{font-size:14px}\n",
);
await copyFile(
  "public/images/psychologist-landing-cover.webp",
  resolve(destination, "static/demos/psychologist/cover.webp"),
);
await copyFile(
  "public/favicon.svg",
  resolve(destination, "static/demos/psychologist/favicon.svg"),
);
await writeFile(template, html);
console.log(
  "Portal demonstration exported with its native protected inquiry form.",
);
