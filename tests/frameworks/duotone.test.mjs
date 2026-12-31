import { describe, expect, test } from "bun:test";
import { createElement } from "react";
import { renderToReadableStream, renderToStaticMarkup } from "react-dom/server";
import { h as preactH } from "preact";
import renderPreact from "preact-render-to-string";
import { createComponent } from "solid-js";
import { renderToString as renderSolid } from "solid-js/web";
import { createSSRApp, h as vueH } from "vue";
import { renderToString as renderVue } from "vue/server-renderer";
import * as lit from "vadivam-lit/duotone";
import * as preact from "vadivam-preact/duotone";
import * as qwik from "vadivam-qwik/duotone";
import * as react from "vadivam-react/duotone";
import { DynamicIcon } from "vadivam-react/duotone/dynamic";
import * as solid from "vadivam-solid/duotone";
import * as vue from "vadivam-vue/duotone";
import { render as renderLit } from "@lit-labs/ssr";
import { collectResult } from "@lit-labs/ssr/lib/render-result.js";

const qwikMarkup = ({ type, props, children }) =>
  `<${type}${Object.entries(props)
    .filter(([, value]) => typeof value !== "object")
    .map(([name, value]) => ` ${name}="${value}"`)
    .join(
      "",
    )}>${[children].flat(Infinity).filter(Boolean).map(qwikMarkup).join("")}</${type}>`;

/** Renders `icon` with `props`, inside a provider when `provided` is given. */
const renderers = {
  react: (icon, props, provided) => {
    const node = createElement(react[icon], props);
    return renderToStaticMarkup(
      provided ? createElement(react.VadivamProvider, provided, node) : node,
    );
  },
  vue: (icon, props, provided) =>
    renderVue(
      createSSRApp({
        render: () =>
          provided
            ? vueH(vue.VadivamProvider, provided, () => vueH(vue[icon], props))
            : vueH(vue[icon], props),
      }),
    ),
  preact: (icon, props, provided) => {
    const node = preactH(preact[icon], props);
    return renderPreact(
      provided ? preactH(preact.VadivamProvider, provided, node) : node,
    );
  },
  solid: (icon, props, provided) =>
    renderSolid(() =>
      provided
        ? createComponent(solid.VadivamProvider, {
            ...provided,
            get children() {
              return createComponent(solid[icon], props);
            },
          })
        : createComponent(solid[icon], props),
    ),
};
const withoutProvider = {
  lit: (icon, props) => collectResult(renderLit(lit[icon](props))),
  qwik: (icon, props) => qwikMarkup(qwik[icon](props)),
};

const shapes = (markup) =>
  [...markup.matchAll(/<path\b([^>]*)>/g)].map(([, attributes]) =>
    Object.fromEntries(
      [...attributes.matchAll(/([\w-]+)="([^"]*)"/g)].map(([, name, value]) => [
        name,
        value,
      ]),
    ),
  );

describe("duotone icons", () => {
  for (const [name, render] of Object.entries({
    ...renderers,
    ...withoutProvider,
  })) {
    test(`${name} draws a second tone that follows the color`, async () => {
      const [tone, ...lines] = shapes(await render("House", {}));
      expect(tone).toMatchObject({
        fill: "currentColor",
        stroke: "none",
        opacity: "0.15",
      });
      expect(lines.length).toBeGreaterThan(0);
      for (const line of lines) expect(line.opacity).toBeUndefined();

      // currentColor would ignore a color that comes in as a prop.
      const [navy] = shapes(await render("House", { color: "navy" }));
      expect(navy).toMatchObject({ fill: "navy", opacity: "0.15" });
    });

    test(`${name} takes a color and an opacity for the second tone`, async () => {
      const props = {
        color: "navy",
        secondaryColor: "gold",
        secondaryOpacity: 0,
      };
      const [fill, line] = shapes(await render("House", props));
      expect(fill).toMatchObject({
        fill: "gold",
        stroke: "none",
        opacity: "0",
      });
      expect(line.opacity).toBeUndefined();
      const [soft] = shapes(await render("LetterX", props));
      expect(soft).toMatchObject({ stroke: "gold", opacity: "0" });
      expect(soft.fill).toBeUndefined();
      const markup = await render("House", {
        ...props,
        secondaryColor: "url(https://example.com/paint.svg#x)",
      });
      expect(markup).not.toMatch(/secondary/i);
      if (name !== "react") expect(markup).not.toContain("example.com");
    });

    test(`${name} draws a single stroke in one tone`, async () => {
      const markup = await render("Minus", { secondaryColor: "gold" });
      expect(shapes(markup)).toHaveLength(1);
      expect(markup).not.toMatch(/gold|opacity/);
    });
  }

  for (const [name, render] of Object.entries(renderers))
    test(`${name} takes the second tone from the provider`, async () => {
      const provided = { secondaryColor: "gold", secondaryOpacity: 1 };
      const [tone] = shapes(await render("House", {}, provided));
      expect(tone).toMatchObject({ fill: "gold", opacity: "1" });
      const [own] = shapes(
        await render("House", { secondaryColor: "tomato" }, provided),
      );
      expect(own).toMatchObject({ fill: "tomato", opacity: "1" });
    });

  test("a custom icon gets a second tone from its node's opacity", () => {
    const iconNode = [
      ["path", { d: "M4 4h16v16H4z", fill: "currentColor", opacity: "0.15" }],
      ["path", { d: "M4 4h16" }],
    ];
    const markup = renderToStaticMarkup(
      createElement(react.Icon, { iconNode, secondaryColor: "gold" }),
    );
    expect(shapes(markup)[0].fill).toBe("gold");
  });

  test("a dynamic React icon sanitizes the second color", async () => {
    const stream = await renderToReadableStream(
      createElement(DynamicIcon, {
        name: "house",
        secondaryColor: "url(https://example.com/paint.svg#x)",
        secondaryOpacity: 1,
      }),
    );
    await stream.allReady;
    const markup = await new Response(stream).text();
    expect(markup).not.toContain("example.com");
    expect(shapes(markup)[0]).toMatchObject({
      fill: "currentColor",
      opacity: "1",
    });
  });
});
