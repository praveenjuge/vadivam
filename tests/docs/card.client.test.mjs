// @vitest-environment happy-dom
import path from "node:path";
import { expect, spyOn, test } from "bun:test";
import { iconsByName } from "vadivam/manifest";
import { createCard } from "../../apps/docs/pages/_lib/browser/card.ts";
import { docsPaths, fromRoot } from "../../apps/docs/scripts/paths.mjs";
import { eventually } from "../helpers.mjs";

test("the landing page's card works before anyone picks an icon", async () => {
  const html = await Bun.file(
    path.join(fromRoot(docsPaths.client), "index.html"),
  ).text();
  const markup = html.match(/<aside class="icon-card"[\s\S]*?<\/aside>/)?.[0];
  document.body.innerHTML = `<div>${markup}</div>`;
  const copy = spyOn(navigator.clipboard, "writeText").mockResolvedValue();
  const stop = new AbortController();
  createCard(document.querySelector("#iconCard"), stop.signal);

  document.querySelector('[data-tab="vue"]').click();
  const code = document.querySelector("[data-card-code]").textContent;
  expect(code).toContain('from "vadivam-vue"');

  document.querySelector('[data-copy="code"]').click();
  await eventually(() => expect(copy).toHaveBeenLastCalledWith(code));
  document.querySelector('[data-copy="svg"]').click();
  await eventually(() =>
    expect(copy).toHaveBeenLastCalledWith(iconsByName.sun.svg),
  );
  stop.abort();
});
