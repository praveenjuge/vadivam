import { describe, expect, test } from "bun:test";
import { utimesSync } from "node:fs";
import path from "node:path";
import {
  createFigma,
  runPlugin,
  type Figma,
  type MockNode,
} from "../../figma-shared/test/figma";
import lucide from "../../../metadata/lucide.json";

const metadata: Record<string, any> = lucide;
const pluginRoot = path.dirname(import.meta.dir);
const red = [{ type: "SOLID", color: { r: 1, g: 0, b: 0 } }];

function start(): Figma {
  const harness = createFigma({ viewportCenter: { x: 200, y: 100 } });
  runPlugin(new URL("../dist/code.js", import.meta.url), harness);
  return harness;
}

const page = (harness: Figma) => harness.figma.currentPage;
const components = (harness: Figma) =>
  page(harness).children.filter((node: MockNode) => node.type === "COMPONENT");
const lastNotice = (harness: Figma) =>
  harness.notifications[harness.notifications.length - 1];
const pluginData = (node: MockNode) =>
  JSON.parse(node.getPluginData("vadivam"));

async function choose(
  harness: Figma,
  iconName: string,
  style = "outline",
): Promise<MockNode> {
  await harness.send({ type: "choose", iconName, style });
  return page(harness).selection[0];
}

function lucideLayer(
  harness: Figma,
  type: string,
  name: string,
  size = 24,
): MockNode {
  const vector = harness.create("VECTOR", { strokes: red, strokeWeight: 1.5 });
  return harness.create(
    type,
    { name, width: size, height: size, children: [vector] },
    page(harness),
  );
}

function container(
  harness: Figma,
  name: string,
  children: MockNode[],
): MockNode {
  return harness.create(
    "FRAME",
    { name, width: 320, height: 200, children },
    page(harness),
  );
}

async function select(harness: Figma, nodes: MockNode[]) {
  const scanned = harness.next("lucide-selection");
  page(harness).selection = nodes;
  return (await scanned).count;
}

describe("inserting and replacing icons", () => {
  test("inserts a described, tagged component at the viewport center", async () => {
    const harness = start();
    expect(harness.last("ready")).toBeDefined();

    const component = await choose(harness, "search");
    expect(component).toMatchObject({
      type: "COMPONENT",
      name: "search",
      width: 24,
      height: 24,
      x: 188,
      y: 88,
      relaunchData: { replace: "Replace search" },
      documentationLinks: [
        { uri: "https://vadivam.praveenjuge.com/icons/search" },
      ],
      exportSettings: [{ format: "SVG", contentsOnly: true }],
    });
    expect(pluginData(component)).toEqual({ schema: 1, iconName: "search" });
    const { tags, categories } = metadata.icons.search;
    const titles = categories.map(
      (id: string) => metadata.categories[id].title,
    );
    expect(component.descriptionMarkdown).toBe(
      `24 px outline icon from Vadivam.\n\n**Categories:** ${titles.join(", ")}\n\n**Tags:** ${tags.join(", ")}`,
    );
    expect(harness.commits).toBe(1);
    expect(lastNotice(harness)).toEqual({
      message: "Inserted search",
      error: false,
    });
    expect(harness.last("complete")).toBeDefined();
  });

  test("lines up icons inserted one after another", async () => {
    const harness = start();
    const first = await choose(harness, "search");
    const second = await choose(harness, "heart");
    expect(second).not.toBe(first);
    expect(second).toMatchObject({ name: "heart", x: 228, y: 88 });
    expect(harness.figma.viewport.center).toEqual({ x: 240, y: 100 });
    expect(first.name).toBe("search");
    expect(components(harness)).toHaveLength(2);
  });

  test("redraws a selected component in place, keeping its size and position", async () => {
    const harness = start();
    const component = await choose(harness, "search");
    await choose(harness, "star");
    Object.assign(component, { x: 30, y: 40 });
    component.resizeWithoutConstraints(32, 32);
    page(harness).selection = [component];

    expect(await choose(harness, "heart")).toBe(component);
    expect(component).toMatchObject({
      name: "heart",
      x: 30,
      y: 40,
      width: 32,
      height: 32,
    });
    expect(pluginData(component).iconName).toBe("heart");
    expect(lastNotice(harness)?.message).toBe("Replaced with heart");
  });

  test("asks before redrawing a component that has instances", async () => {
    const harness = start();
    const component = await choose(harness, "search");
    harness.instanceOf(component);
    page(harness).selection = [];
    page(harness).selection = [component];
    await choose(harness, "star");
    const confirmation = harness.last("confirm-replace")!;
    expect(confirmation).toMatchObject({ iconName: "star", instanceCount: 1 });
    expect(component.name).toBe("search");

    await harness.send({
      type: "confirm-replace",
      requestId: confirmation.requestId,
      accepted: false,
    });
    expect(component.name).toBe("search");
    await harness.send({
      type: "confirm-replace",
      requestId: confirmation.requestId,
      accepted: true,
    });
    expect(lastNotice(harness)).toEqual({
      message: "This replacement request has expired",
      error: true,
    });

    await choose(harness, "star");
    const commits = harness.commits;
    await harness.send({
      type: "confirm-replace",
      requestId: harness.last("confirm-replace")!.requestId,
      accepted: true,
    });
    expect(component.name).toBe("star");
    expect(harness.commits).toBe(commits + 1);
  });

  test("replaces only a selected instance, where it sits", async () => {
    const harness = start();
    const component = await choose(harness, "search");
    const instance = harness.instanceOf(component);
    Object.assign(instance, { x: 80, y: 90 });
    page(harness).selection = [instance];

    const replacement = await choose(harness, "moon");
    expect(replacement).not.toBe(component);
    expect(replacement).toMatchObject({
      type: "COMPONENT",
      name: "moon",
      x: 80,
      y: 90,
    });
    expect(component.name).toBe("search");
    expect(instance.removed).toBe(true);
    expect(lastNotice(harness)?.message).toBe("Replaced this use with moon");
  });

  test("inserts solid icons and moves an icon's color between stroke and fill", async () => {
    const harness = start();
    const solid = await choose(harness, "search", "solid");
    expect(solid).toMatchObject({
      name: "search-solid",
      relaunchData: { replace: "Replace search-solid" },
    });
    expect(pluginData(solid)).toEqual({
      schema: 1,
      iconName: "search",
      style: "solid",
    });
    expect(solid.descriptionMarkdown).toStartWith(
      "24 px solid icon from Vadivam.",
    );

    const outline = await choose(harness, "heart");
    for (const child of outline.children) child.strokes = red;
    await choose(harness, "star");
    page(harness).selection = [outline];
    await choose(harness, "heart", "solid");
    expect(outline.name).toBe("heart-solid");
    for (const child of outline.children) expect(child.fills).toEqual(red);
  });

  test("inserts duotone icons and keeps a second tone changed by hand", async () => {
    const harness = start();
    const icon = await choose(harness, "heart", "duotone");
    expect(icon.name).toBe("heart-duotone");
    const [tone, ...lines] = icon.children;
    expect(tone).toMatchObject({ name: "Second tone", opacity: 0.15 });
    expect(tone.strokes).toEqual([]);
    for (const line of lines)
      expect(line).toMatchObject({ opacity: 1, fills: [] });

    for (const line of lines) line.strokes = red;
    tone.fills = red;
    await choose(harness, "moon");
    page(harness).selection = [icon];
    await choose(harness, "star", "duotone");
    expect(icon.children[0]).toMatchObject({ fills: red, opacity: 0.15 });
    expect(icon.children[0].strokes).toEqual([]);

    // The usual strength of a softened line, but picked by hand for a filled one.
    icon.children[0].opacity = 0.3;
    await choose(harness, "moon", "duotone");
    expect(icon.children[0].opacity).toBe(0.3);

    const gold = [{ type: "SOLID", color: { r: 1, g: 0.8, b: 0 } }];
    Object.assign(icon.children[0], { fills: gold, opacity: 0.9 });
    // This one softens a line instead of filling a shape.
    await choose(harness, "plus", "duotone");
    expect(icon.children[0]).toMatchObject({
      name: "Second tone",
      strokes: gold,
      fills: [],
      opacity: 0.9,
    });
    expect(icon.children[1].strokes).toEqual(red);

    await choose(harness, "plus");
    for (const child of icon.children)
      expect(child).toMatchObject({ strokes: red, opacity: 1 });
  });

  test("rejects unknown icons and styles without touching the document", async () => {
    const harness = start();
    await harness.send({
      type: "choose",
      iconName: "not-an-icon",
      style: "outline",
    });
    expect(lastNotice(harness)).toEqual({
      message: "Unknown Vadivam icon",
      error: true,
    });
    await harness.send({ type: "choose", iconName: "search", style: "bold" });
    expect(lastNotice(harness)).toEqual({
      message: "Unsupported plugin action",
      error: true,
    });
    expect(harness.last("error")).toBeDefined();
    expect(page(harness).children).toHaveLength(0);
    expect(harness.commits).toBe(0);
  });
});

describe("swapping Lucide icons", () => {
  test("finds Lucide icons in the selection and swaps them for Vadivam components", async () => {
    const harness = start();
    const vadivam = await choose(harness, "search");
    const arrow = lucideLayer(harness, "FRAME", "lucide/ArrowRight", 16);
    const secondArrow = lucideLayer(harness, "FRAME", "arrow-right", 20);
    const home = lucideLayer(harness, "GROUP", "home");
    const digits = lucideLayer(harness, "FRAME", "ArrowDown01Icon");
    const star = lucideLayer(harness, "COMPONENT", "star");
    const starUse = harness.instanceOf(star);
    const bell = harness.instanceOf({
      id: "remote-bell",
      name: "Bell",
      instances: [],
      getPluginData: () => "",
    });
    const label = harness.create(
      "FRAME",
      { name: "search", children: [harness.create("TEXT")] },
      page(harness),
    );
    const notSquare = lucideLayer(harness, "FRAME", "heart");
    notSquare.width = 40;
    const button = lucideLayer(harness, "FRAME", "search");
    button.insertChild(
      0,
      harness.create("RECTANGLE", {
        fills: [{ type: "SOLID", color: { r: 0, g: 0, b: 1 } }],
      }),
    );
    Object.assign(arrow, { x: 12, layoutGrow: 1 });
    const card = container(harness, "Card", [
      arrow,
      secondArrow,
      home,
      digits,
      star,
      starUse,
      bell,
      label,
      notSquare,
      button,
      vadivam,
    ]);

    expect(await select(harness, [card])).toBe(6);
    const commits = harness.commits;
    await harness.send({ type: "swap-lucide" });
    expect(harness.commits).toBe(commits + 1);
    expect(lastNotice(harness)?.message).toBe(
      "Swapped 6 Lucide icons for Vadivam",
    );

    const [
      arrowComponent,
      arrowInstance,
      house,
      arrowDown,
      starComponent,
      starInstance,
      bellComponent,
      ...rest
    ] = card.children;
    expect(arrowComponent).toMatchObject({
      type: "COMPONENT",
      name: "arrow-right",
      width: 16,
      height: 16,
      x: 12,
      layoutGrow: 1,
    });
    for (const child of arrowComponent.children) {
      expect(child).toMatchObject({
        strokes: red,
        strokeWeight: 1.5,
        constraints: { horizontal: "SCALE", vertical: "SCALE" },
      });
    }
    expect(await arrowInstance.getMainComponentAsync()).toBe(arrowComponent);
    expect(arrowInstance).toMatchObject({
      type: "INSTANCE",
      width: 20,
      height: 20,
    });
    expect(house).toMatchObject({ type: "COMPONENT", name: "house" });
    expect(arrowDown).toMatchObject({
      type: "COMPONENT",
      name: "arrow-down-0-1",
    });
    expect(starComponent).toBe(star);
    expect(pluginData(star).iconName).toBe("star");
    expect(
      star.children.every((child: MockNode) => child.strokeWeight === 1.5),
    ).toBe(true);
    expect(starInstance).toBe(starUse);
    expect(bellComponent).toMatchObject({ type: "COMPONENT", name: "bell" });
    expect(rest).toEqual([label, notSquare, button, vadivam]);
    expect(arrow.removed).toBe(true);
    expect(page(harness).selection).toHaveLength(6);

    expect(await select(harness, [card])).toBe(0);
    await harness.send({ type: "swap-lucide" });
    expect(lastNotice(harness)).toEqual({
      message: "No Lucide icons in the selection",
      error: true,
    });
  });

  test("removes the new component when a swap cannot be placed", async () => {
    const harness = start();
    const arrow = lucideLayer(harness, "FRAME", "arrow-right");
    const locked = container(harness, "Locked", [arrow]);
    locked.insertChild = () => {
      throw new Error("This layer is locked");
    };
    expect(await select(harness, [locked])).toBe(1);

    await harness.send({ type: "swap-lucide" });
    expect(lastNotice(harness)).toEqual({
      message: "This layer is locked",
      error: true,
    });
    expect(components(harness)).toHaveLength(0);
    expect(locked.children).toEqual([arrow]);
  });

  test("swaps the layers it can and reports the ones it can't", async () => {
    const harness = start();
    const blocked = lucideLayer(harness, "FRAME", "arrow-right");
    const locked = container(harness, "Locked", [blocked]);
    locked.insertChild = () => {
      throw new Error("This layer is locked");
    };
    const open = container(harness, "Open", [
      lucideLayer(harness, "FRAME", "bell"),
    ]);
    expect(await select(harness, [locked, open])).toBe(2);

    await harness.send({ type: "swap-lucide" });
    expect(lastNotice(harness)?.message).toBe(
      "Swapped 1 Lucide icon for Vadivam; couldn't swap arrow-right: This layer is locked",
    );
    expect(harness.commits).toBe(1);
    expect(locked.children).toEqual([blocked]);
    expect(open.children[0]).toMatchObject({ type: "COMPONENT", name: "bell" });
  });
});

describe("package", () => {
  test("inserts every icon in the repository in every style", async () => {
    const harness = start();
    const names = [
      ...new Bun.Glob("*.svg").scanSync(`${pluginRoot}/../../icons`),
    ].map((file) => path.basename(file, ".svg"));
    for (const name of names) {
      for (const style of ["outline", "solid", "duotone"])
        await choose(harness, name, style);
    }
    expect(harness.notifications.filter((notice) => notice.error)).toEqual([]);
    expect(components(harness)).toHaveLength(names.length * 3);
  });

  test("keeps the registered plugin ID the README documents", async () => {
    const manifest = await Bun.file(`${pluginRoot}/manifest.json`).json();
    const readme = await Bun.file(`${pluginRoot}/README.md`).text();
    expect(readme).toContain(`registered plugin ID \`${manifest.id}\``);
  });

  test("watch mode rebuilds ui.html when the stylesheet changes", async () => {
    // esbuild can miss a touch on a file saved seconds before the build.
    const stylesheet = `${pluginRoot}/src/ui.css`;
    const { atime, mtime } = await Bun.file(stylesheet).stat();
    const minuteAgo = new Date(Date.now() - 60_000);
    utimesSync(stylesheet, minuteAgo, minuteAgo);
    const child = Bun.spawn(["bun", "scripts/build.mjs", "--watch"], {
      cwd: pluginRoot,
      stdout: "pipe",
      stderr: "pipe",
    });
    const errors = new Response(child.stderr).text();
    const text = child.stdout.pipeThrough(new TextDecoderStream());
    const chunks = text[Symbol.asyncIterator]();
    let output = "";
    const seen = async (pattern: string, times: number) => {
      while (output.split(pattern).length - 1 < times) {
        const { done, value } = await chunks.next();
        if (done)
          throw new Error(
            `Watch build exited with code ${await child.exited}:\n${output}${await errors}`,
          );
        output += value;
      }
    };
    try {
      await seen("watching for changes", 1);
      await seen("wrote dist/ui.html", 1);
      const now = new Date();
      utimesSync(stylesheet, now, now);
      await seen("wrote dist/ui.html", 2);
    } finally {
      child.kill();
      await child.exited;
      utimesSync(stylesheet, atime, mtime);
    }
    expect(await errors).not.toContain("Could not resolve");
  }, 30_000);
});
