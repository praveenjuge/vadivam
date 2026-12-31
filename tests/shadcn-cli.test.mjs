import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import path from "node:path";
import { $ } from "bun";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import { icons } from "vadivam/manifest";
import { buildShadcnRegistry } from "../scripts/generators/shadcn.mjs";
import {
  repoRoot as root,
  svgAttributes,
  tagAttributes,
  temporaryDirectory,
} from "./helpers.mjs";

const cli = path.join(root, "node_modules/shadcn/dist/index.js");
const tsc = path.join(root, "node_modules/typescript/bin/tsc");
const node = Bun.which("node");
if (!node) throw new Error("The shadcn CLI tests need Node on PATH.");
const picked = icons.filter(({ name }) =>
  ["activity", "arrow-right"].includes(name),
);
const pickedDuotone = picked.map((icon) => ({
  ...icon,
  svg: icon.duotone.svg,
  iconNode: icon.duotone.iconNode,
}));
const pickedSolid = picked.map((icon) => ({
  ...icon,
  svg: icon.solid.svg,
  iconNode: icon.solid.iconNode,
}));

let project;
let server;
let registryUrl;
const installs = {};

const fetchGuard = `const realFetch = globalThis.fetch;
globalThis.fetch = (input, init) => {
  const url = new URL(typeof input === "string" || input instanceof URL ? input : input.url);
  if (url.hostname !== "127.0.0.1") {
    console.error("[blocked network request] " + url.href);
    return Promise.reject(new TypeError("Blocked network request: " + url.href));
  }
  return realFetch(input, init);
};
`;

// A synchronous spawn would block the registry server in this process.
async function shadcn(...args) {
  const child = Bun.spawn(
    [
      node,
      "--import",
      path.join(project, "fetch-guard.mjs"),
      cli,
      ...args,
      "--cwd",
      project,
    ],
    {
      env: {
        ...process.env,
        CI: "1",
        NO_COLOR: "1",
        REGISTRY_URL: `${registryUrl}/shadcn/r`,
      },
      stdout: "pipe",
      stderr: "pipe",
      timeout: 90_000,
    },
  );
  const [stdout, stderr, status] = await Promise.all([
    new Response(child.stdout).text(),
    new Response(child.stderr).text(),
    child.exited,
  ]);
  const output = `${stdout}\n${stderr}`;
  expect(output).not.toContain("[blocked network request]");
  if (status !== 0)
    throw new Error(`shadcn ${args.join(" ")} failed (${status}):\n${output}`);
  return output;
}

beforeAll(async () => {
  project = (await temporaryDirectory()).path;
  const publicDir = path.join(project, "public");
  server = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    async fetch(request) {
      const file = Bun.file(
        path.join(publicDir, new URL(request.url).pathname),
      );
      return (await file.exists())
        ? new Response(file, {
            headers: { "Content-Type": "application/json" },
          })
        : new Response("Not found", { status: 404 });
    },
  });
  registryUrl = `http://127.0.0.1:${server.port}`;
  await buildShadcnRegistry(
    { outline: picked, solid: pickedSolid, duotone: pickedDuotone },
    path.join(publicDir, "r"),
    { baseUrl: registryUrl },
  );
  await Bun.write(
    path.join(publicDir, "shadcn/r/colors/neutral.json"),
    JSON.stringify({
      inlineColors: { light: {}, dark: {} },
      cssVars: { light: {}, dark: {} },
      inlineColorsTemplate: "",
      cssVarsTemplate: "",
    }),
  );

  await $`ln -s ${path.join(root, "node_modules")} ${path.join(project, "node_modules")}`;
  await Bun.write(path.join(project, "fetch-guard.mjs"), fetchGuard);
  await Bun.write(path.join(project, "src/app/globals.css"), "");
  await Bun.write(
    path.join(project, "package.json"),
    JSON.stringify({
      name: "shadcn-consumer",
      private: true,
      type: "module",
      dependencies: { react: "*", "react-dom": "*" },
    }),
  );
  await Bun.write(
    path.join(project, "tsconfig.json"),
    JSON.stringify({
      compilerOptions: {
        target: "ES2022",
        module: "ESNext",
        moduleResolution: "Bundler",
        jsx: "react-jsx",
        strict: true,
        noEmit: true,
        skipLibCheck: true,
        verbatimModuleSyntax: true,
        types: [],
        paths: { "@/*": ["./src/*"] },
      },
      include: ["src"],
    }),
  );
  await Bun.write(
    path.join(project, "components.json"),
    JSON.stringify({
      $schema: "https://ui.shadcn.com/schema.json",
      style: "new-york",
      rsc: true,
      tsx: true,
      tailwind: {
        config: "",
        css: "src/app/globals.css",
        baseColor: "neutral",
        cssVariables: true,
      },
      aliases: {
        components: "@/components",
        utils: "@/lib/utils",
        ui: "@/components/ui",
        lib: "@/lib",
        hooks: "@/hooks",
      },
      registries: {
        "@vadivam": `${registryUrl}/r/{name}.json`,
        "@vadivam-solid": `${registryUrl}/r/solid/{name}.json`,
        "@vadivam-duotone": `${registryUrl}/r/duotone/{name}.json`,
      },
    }),
  );

  installs.byUrl = await shadcn(
    "add",
    `${registryUrl}/r/activity.json`,
    "--yes",
    "--overwrite",
  );
  installs.byNamespace = await shadcn(
    "add",
    "@vadivam/arrow-right",
    "--yes",
    "--overwrite",
  );
  installs.solid = await shadcn(
    "add",
    "@vadivam-solid/activity",
    "@vadivam-duotone/activity",
    "--yes",
    "--overwrite",
  );
}, 300_000);

afterAll(async () => {
  server?.stop(true);
  if (project) await $`rm -rf ${project}`;
});

const iconsDir = () => path.join(project, "src/components/icons");

describe("shadcn CLI install", () => {
  test("adds an icon by URL together with the shared base component", async () => {
    expect(installs.byUrl).toContain("src/components/icons/vadivam-icon.tsx");
    expect(installs.byUrl).toContain("src/components/icons/activity.tsx");
    const installed = await Bun.file(
      path.join(iconsDir(), "activity.tsx"),
    ).text();
    const [{ content }] = (
      await Bun.file(path.join(project, "public/r/activity.json")).json()
    ).files;
    expect(installed).toBe(content);
  });

  test("adds an icon through the @vadivam namespace and finds it with search", async () => {
    expect(installs.byNamespace).toContain(
      "src/components/icons/arrow-right.tsx",
    );
    expect(
      await Bun.file(path.join(iconsDir(), "arrow-right.tsx")).exists(),
    ).toBe(true);
    const output = await shadcn("search", "@vadivam", "-q", "arrow-right");
    expect(output).toContain("@vadivam/arrow-right");
  }, 120_000);

  test("adds a solid icon through the @vadivam-solid namespace beside the outline one", async () => {
    expect(installs.solid).toContain(
      "src/components/icons/solid/vadivam-icon.tsx",
    );
    expect(installs.solid).toContain("src/components/icons/solid/activity.tsx");
    expect(await Bun.file(path.join(iconsDir(), "activity.tsx")).exists()).toBe(
      true,
    );
  });

  test("installed components typecheck under strict TypeScript", async () => {
    await Bun.write(
      path.join(project, "src/app/page.tsx"),
      `import { useRef } from "react";
import { Activity } from "@/components/icons/activity";
import ArrowRight, { ArrowRightIcon } from "@/components/icons/arrow-right";
import { Activity as DuotoneActivity } from "@/components/icons/duotone/activity";
import { Activity as SolidActivity } from "@/components/icons/solid/activity";

export function Page() {
  const ref = useRef<SVGSVGElement>(null);
  return (
    <nav>
      <Activity ref={ref} size={32} color="red" strokeWidth={1.5} absoluteStrokeWidth title="Pulse" className="icon" onClick={() => {}} />
      <ArrowRight aria-label="Next" />
      <ArrowRightIcon size="1em" />
      <SolidActivity size={32} color="red" title="Pulse" />
    </nav>
  );
}

// @ts-expect-error size must be a number or string
export const invalid = <Activity size={{}} />;

// @ts-expect-error solid icons have no stroke
export const solidStroke = <SolidActivity strokeWidth={2} />;
export const duotone = (
  <DuotoneActivity strokeWidth={2} secondaryColor="gold" secondaryOpacity={1} />
);
`,
    );
    const result = await $`bun ${tsc} -p ${project}`.nothrow().quiet();
    expect(`${result.stdout}${result.stderr}`).toBe("");
    expect(result.exitCode).toBe(0);
  }, 120_000);

  test("installed components render the icon with the documented props", async () => {
    const { Activity } = await import(path.join(iconsDir(), "activity.tsx"));
    const icon = picked.find(({ name }) => name === "activity");

    const markup = renderToStaticMarkup(createElement(Activity));
    expect(svgAttributes(markup)).toEqual({
      ...svgAttributes(icon.svg),
      class: "vadivam vadivam-activity",
      "aria-hidden": "true",
    });
    expect(tagAttributes(markup, "path")).toEqual(
      tagAttributes(icon.svg, "path"),
    );

    const labelled = renderToStaticMarkup(
      createElement(Activity, {
        size: 48,
        color: "red",
        strokeWidth: 2,
        absoluteStrokeWidth: true,
        title: "Pulse",
        className: "x",
      }),
    );
    expect(labelled).toContain('width="48"');
    expect(labelled).toContain('stroke="red"');
    expect(labelled).toContain('stroke-width="1"');
    expect(labelled).toContain('class="vadivam vadivam-activity x"');
    expect(labelled).toContain('role="img"');
    expect(labelled).toContain("<title>Pulse</title>");
    expect(labelled).not.toContain("aria-hidden");

    const named = renderToStaticMarkup(
      createElement(Activity, { "aria-label": "Activity" }),
    );
    expect(named).toContain('aria-label="Activity"');
    expect(named).not.toContain("aria-hidden");
  });

  test("installed solid components paint a fill", async () => {
    const { Activity } = await import(
      path.join(iconsDir(), "solid/activity.tsx")
    );
    const icon = pickedSolid.find(({ name }) => name === "activity");
    const markup = renderToStaticMarkup(
      createElement(Activity, { color: "red" }),
    );
    expect(svgAttributes(markup)).toEqual({
      ...svgAttributes(icon.svg),
      fill: "red",
      class: "vadivam vadivam-activity",
      "aria-hidden": "true",
    });
    expect(tagAttributes(markup, "path")).toEqual(
      tagAttributes(icon.svg, "path"),
    );
  });
});
