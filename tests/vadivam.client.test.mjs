// @vitest-environment happy-dom
import { describe, expect, spyOn, test } from "bun:test";
import { Activity, createElement, createIcons, icons } from "vadivam";
import {
  eventually,
  expectSafeIconMarkup,
  unsafeIconNode,
} from "./helpers.mjs";

describe("vadivam browser API", () => {
  test("createElement renders a customizable SVG", () => {
    const svg = createElement(Activity, {
      width: 32,
      class: "custom",
      fill: "url(#trusted-paint)",
      onload: "alert(1)",
      href: "https://example.com",
      stroke: "url(https://example.com/paint.svg#x)",
      style: "background-image: image-set('https://example.com/track.png' 1x)",
      "aria-label": "Open URL(example)",
    });
    expect(svg.tagName.toLowerCase()).toBe("svg");
    expect(svg.getAttribute("width")).toBe("32");
    expect(svg.getAttribute("class")).toBe("custom");
    expect(svg.getAttribute("fill")).toBe("url(#trusted-paint)");
    expect(svg.getAttribute("onload")).toBeNull();
    expect(svg.getAttribute("href")).toBeNull();
    expect(svg.getAttribute("stroke")).toBe("currentColor");
    expect(svg.getAttribute("style")).toBeNull();
    expect(svg.getAttribute("aria-label")).toBe("Open URL(example)");
    expect(svg.querySelector("path")).not.toBeNull();
    expect(svg.querySelector("path").getAttribute("key")).toBeNull();
  });

  test("createElement keeps safe recursive geometry and removes executable SVG", () => {
    const svg = createElement(
      [
        [
          "rect",
          { x: 2, y: 2, width: 20, height: 20, rx: 2, "data-part": "frame" },
          unsafeIconNode,
        ],
      ],
      {
        width: 32,
        "aria-label": "Safe custom icon",
        innerHTML: "<script>alert(1)</script>",
        onload: "alert(1)",
        srcdoc: "<script>alert(1)</script>",
      },
    );

    expectSafeIconMarkup(svg.outerHTML);
    expect(svg.querySelectorAll("rect > path")).toHaveLength(2);
    expect(svg.querySelector("rect").getAttribute("data-part")).toBe("frame");
    expect(svg.getAttribute("aria-label")).toBe("Safe custom icon");
    expect(svg.getAttribute("srcdoc")).toBeNull();
  });

  test("createElement safely bounds cyclic and deeply nested custom data", () => {
    const cyclicChildren = [];
    cyclicChildren.push([
      "rect",
      { x: 2, y: 2, width: 20, height: 20 },
      cyclicChildren,
    ]);

    let deepChildren = [["path", { d: "M2 2h2" }]];
    for (let depth = 0; depth < 100; depth += 1) {
      deepChildren = [
        ["rect", { x: 2, y: 2, width: 20, height: 20 }, deepChildren],
      ];
    }

    const cyclicSvg = createElement(cyclicChildren);
    const deepSvg = createElement(deepChildren);
    expect(cyclicSvg.querySelectorAll("rect")).toHaveLength(1);
    expect(deepSvg.querySelectorAll("rect").length).toBeLessThanOrEqual(33);
    expect(deepSvg.querySelector("path")).toBeNull();
  });

  test("createIcons replaces matching elements and merges attributes", () => {
    const root = document.createElement("div");
    root.innerHTML =
      '<i data-vadivam="activity" class="existing" aria-label="Activity"></i>';
    createIcons({
      icons: { Activity },
      root,
      attrs: { class: "defaults", width: 40 },
    });
    const svg = root.querySelector("svg");
    expect(svg.getAttribute("data-vadivam")).toBe("activity");
    expect(svg.getAttribute("width")).toBe("40");
    expect(svg.getAttribute("class")).toBe(
      "vadivam vadivam-activity existing defaults",
    );
    expect(svg.getAttribute("aria-label")).toBe("Activity");
    expect(svg.getAttribute("aria-hidden")).toBeNull();
  });

  test("createIcons hides only unlabelled icons, wherever the label comes from", () => {
    const root = document.createElement("div");
    root.innerHTML = '<i data-vadivam="activity"></i>';
    createIcons({ icons: { Activity }, root });
    expect(root.querySelector("svg").getAttribute("aria-hidden")).toBe("true");

    root.innerHTML = '<i data-vadivam="activity"></i>';
    createIcons({
      icons: { Activity },
      root,
      attrs: { "aria-label": "Activity" },
    });
    expect(root.querySelector("svg").getAttribute("aria-label")).toBe(
      "Activity",
    );
    expect(root.querySelector("svg").getAttribute("aria-hidden")).toBeNull();

    root.innerHTML = '<i data-vadivam="activity"></i>';
    createIcons({
      icons: { Activity },
      root,
      attrs: { "aria-label": undefined },
    });
    expect(root.querySelector("svg").getAttribute("aria-label")).toBeNull();
    expect(root.querySelector("svg").getAttribute("aria-hidden")).toBe("true");
  });

  test("createIcons finds attribute names that need escaping in a selector", () => {
    const root = document.createElement("div");
    root.innerHTML = '<i data.icon="activity"></i><i xml:icon="activity"></i>';
    createIcons({ icons: { Activity }, root, nameAttr: "data.icon" });
    createIcons({ icons: { Activity }, root, nameAttr: "xml:icon" });
    expect(root.querySelectorAll("svg")).toHaveLength(2);
  });

  test("createIcons sanitizes poisoned registry entries and root attributes", () => {
    const root = document.createElement("div");
    root.innerHTML =
      '<i data-vadivam="poisoned" onload="alert(1)" href="javascript:alert(1)"></i>';
    createIcons({
      icons: { Poisoned: unsafeIconNode },
      root,
      attrs: { innerHTML: "<script>alert(1)</script>" },
    });
    expectSafeIconMarkup(root.querySelector("svg").outerHTML);
  });

  test("createIcons supports custom attributes, templates, and shadow roots", () => {
    const host = document.createElement("div");
    const shadow = host.attachShadow({ mode: "open" });
    shadow.innerHTML =
      '<span data-icon="activity"></span><template><span data-icon="activity"></span></template>';
    createIcons({
      icons,
      nameAttr: "data-icon",
      root: shadow,
      inTemplates: true,
    });
    expect(shadow.querySelector("svg")).not.toBeNull();
    expect(
      shadow.querySelector("template").content.querySelector("svg"),
    ).not.toBeNull();
  });

  test("createIcons reports missing configuration and names", () => {
    expect(() => createIcons()).toThrow("provide an icons object");
    expect(() => createIcons({ icons, nameAttr: "] *" })).toThrow(
      "invalid nameAttr",
    );
    const root = document.createElement("div");
    root.innerHTML = '<i data-vadivam="missing"></i>';
    const warning = spyOn(console, "warn").mockImplementation(() => {});
    createIcons({ icons: { Activity }, root });
    expect(warning).toHaveBeenCalledTimes(1);
    expect(root.querySelector("i")).not.toBeNull();
    warning.mockRestore();
  });
});

describe("<vadivam-icon>", () => {
  const rendered = (
    element,
    check = (svg) => expect(svg.querySelector("path")).not.toBeNull(),
  ) =>
    eventually(() => {
      const svg = element.shadowRoot.querySelector("svg");
      expect(svg).not.toBeNull();
      check(svg);
      return svg;
    });

  test("registers once and lazy-loads the named icon", async () => {
    const { VadivamIconElement, iconNames } = await import("vadivam/elements");
    expect(customElements.get("vadivam-icon")).toBe(VadivamIconElement);
    expect(iconNames).toContain("activity");
    const element = document.createElement("vadivam-icon");
    element.setAttribute("name", "activity");
    document.body.append(element);
    const svg = await rendered(element);
    expect(svg.getAttribute("class")).toBe("vadivam vadivam-activity");
    expect(svg.getAttribute("part")).toBe("svg");
    expect(svg.getAttribute("stroke")).toBe("currentColor");
    expect(svg.getAttribute("stroke-width")).toBe("2");
    expect(svg.getAttribute("aria-hidden")).toBe("true");
    expect(element.shadowRoot.querySelector("style").textContent).toContain(
      "width:24px;height:24px",
    );
    element.remove();
  });

  test("applies size, color, stroke, and label attributes", async () => {
    await import("vadivam/elements");
    const host = document.createElement("div");
    host.innerHTML =
      '<vadivam-icon name="search" size="48" color="navy" stroke-width="2" absolute-stroke-width label="Search"></vadivam-icon>';
    document.body.append(host);
    const element = host.firstElementChild;
    const svg = await rendered(element);
    expect(svg.getAttribute("stroke")).toBe("navy");
    expect(svg.getAttribute("stroke-width")).toBe("2");
    expect(svg.querySelector("path").getAttribute("vector-effect")).toBe(
      "non-scaling-stroke",
    );
    expect(svg.getAttribute("role")).toBe("img");
    expect(svg.getAttribute("aria-label")).toBe("Search");
    expect(svg.querySelector("title").textContent).toBe("Search");
    expect(element.shadowRoot.querySelector("style").textContent).toContain(
      "width:48px;height:48px",
    );

    element.setAttribute("name", "activity");
    element.setAttribute("absolute-stroke-width", "false");
    const activity = await rendered(element, (next) =>
      expect(next.getAttribute("class")).toBe("vadivam vadivam-activity"),
    );
    expect(
      activity.querySelector("path").getAttribute("vector-effect"),
    ).toBeNull();
    expect(element.shadowRoot.querySelectorAll("svg")).toHaveLength(1);
    host.remove();
  });

  test('draws the solid twin with variant="solid"', async () => {
    await import("vadivam/elements");
    const element = document.createElement("vadivam-icon");
    element.setAttribute("name", "activity");
    element.setAttribute("variant", "solid");
    element.setAttribute("color", "navy");
    element.setAttribute("absolute-stroke-width", "");
    document.body.append(element);
    const svg = await rendered(element);
    expect(svg.getAttribute("fill")).toBe("navy");
    expect(svg.getAttribute("fill-rule")).toBe("evenodd");
    expect(svg.getAttribute("stroke")).toBeNull();
    expect(svg.querySelector("path").getAttribute("vector-effect")).toBeNull();
    const solidPath = svg.querySelector("path").getAttribute("d");

    element.removeAttribute("variant");
    const outline = await rendered(element, (next) =>
      expect(next.getAttribute("stroke")).toBe("navy"),
    );
    expect(outline.querySelector("path").getAttribute("d")).not.toBe(solidPath);
    element.remove();
  });

  test('draws the duotone twin with variant="duotone"', async () => {
    await import("vadivam/elements");
    const element = document.createElement("vadivam-icon");
    element.setAttribute("name", "house");
    element.setAttribute("color", "navy");
    document.body.append(element);
    await rendered(element);
    // The outline is loaded first, so the two must not share a cached icon.
    element.setAttribute("variant", "duotone");
    const second = (svg) => {
      const tone = svg.querySelector("[opacity]");
      return [tone?.getAttribute("fill"), tone?.getAttribute("opacity")];
    };
    const svg = await rendered(element, (next) =>
      expect(second(next)).toEqual(["navy", "0.25"]),
    );
    expect(svg.getAttribute("stroke")).toBe("navy");
    element.setAttribute("secondary-color", "gold");
    element.setAttribute("secondary-opacity", "1");
    await rendered(element, (next) =>
      expect(second(next)).toEqual(["gold", "1"]),
    );
    element.remove();
  });

  test("ignores unknown names and unsafe attribute values", async () => {
    await import("vadivam/elements");
    const element = document.createElement("vadivam-icon");
    element.setAttribute("name", "__proto__");
    element.setAttribute("color", "url(https://example.com/paint.svg#x)");
    element.setAttribute("size", "10px;background:url(https://example.com)");
    document.body.append(element);
    const svg = await rendered(element, () => {});
    expect(svg.querySelector("path")).toBeNull();
    expect(svg.getAttribute("stroke")).toBe("currentColor");
    expect(element.shadowRoot.querySelector("style").textContent).not.toContain(
      "example.com",
    );
    element.remove();
  });
});
