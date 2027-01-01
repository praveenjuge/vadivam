const npm = (target) => ({ registry: "npm", ...target });

const published = [
  npm({
    id: "core",
    lucide: ["lucide"],
    lucideManual: {
      "lucide-static":
        "use vadivam/icons/<name>.svg, vadivam/strings/<name>, the sprite, or the font",
    },
    label: "SVG and JavaScript",
    packageName: "vadivam",
    directory: "packages/vadivam",
    dynamicIcon: {
      lookup:
        'No DynamicIcon in vadivam; validate names with iconNames from "vadivam/manifest", or render <vadivam-icon name="…"> from "vadivam/elements".',
    },
    description:
      "Pixel-perfect 24px outline, solid, and duotone SVG icons with tree-shakeable ESM imports and metadata.",
    keywords: ["javascript"],
    readmeSearchPhrase:
      "Tree-shakeable 24px outline, solid, and duotone SVG icons for JavaScript",
  }),
  npm({
    id: "react",
    lucide: ["lucide-react"],
    label: "React",
    lang: "tsx",
    framework: true,
    packageName: "vadivam-react",
    directory: "packages/vadivam-react",
    dynamicIcon: { export: "named" },
    description:
      "Pixel-perfect 24px outline, solid, and duotone icon components for React with tree-shakeable imports.",
    keywords: ["react", "react-icons"],
    readmeSearchPhrase:
      "Tree-shakeable 24px outline, solid, and duotone SVG icons for React",
  }),
  npm({
    id: "react-native",
    lucide: ["lucide-react-native"],
    label: "React Native",
    lang: "tsx",
    framework: true,
    packageName: "vadivam-react-native",
    peers: ["react-native-svg"],
    directory: "packages/vadivam-react-native",
    dynamicIcon: { export: "named" },
    description:
      "Pixel-perfect 24px outline, solid, and duotone icons for React Native and Expo, powered by react-native-svg.",
    keywords: ["react-native", "react-native-svg", "expo"],
    readmeSearchPhrase:
      "Tree-shakeable 24px outline, solid, and duotone icons for React Native and Expo",
  }),
  npm({
    id: "vue",
    lucide: ["lucide-vue-next", "@lucide/vue"],
    lucideManual: {
      "lucide-vue": "Vue 2 is not supported; vadivam-vue targets Vue 3",
    },
    label: "Vue",
    lang: "vue",
    framework: true,
    packageName: "vadivam-vue",
    directory: "packages/vadivam-vue",
    dynamicIcon: { export: "named" },
    description:
      "Pixel-perfect 24px outline, solid, and duotone icon components for Vue with tree-shakeable imports.",
    keywords: ["vue", "vue-icons"],
    readmeSearchPhrase:
      "Tree-shakeable 24px outline, solid, and duotone SVG icons for Vue",
  }),
  npm({
    id: "svelte",
    lucide: ["lucide-svelte", "@lucide/svelte"],
    label: "Svelte",
    lang: "svelte",
    framework: true,
    packageName: "vadivam-svelte",
    directory: "packages/vadivam-svelte",
    dynamicIcon: { export: "default" },
    description:
      "Pixel-perfect 24px outline, solid, and duotone icon components for Svelte with tree-shakeable imports.",
    keywords: ["svelte", "svelte-icons"],
    readmeSearchPhrase:
      "Tree-shakeable 24px outline, solid, and duotone SVG icons for Svelte",
  }),
  npm({
    id: "solid",
    lucide: ["lucide-solid"],
    label: "Solid",
    lang: "tsx",
    framework: true,
    packageName: "vadivam-solid",
    directory: "packages/vadivam-solid",
    dynamicIcon: { export: "named" },
    description:
      "Pixel-perfect 24px outline, solid, and duotone icon components for Solid with tree-shakeable imports.",
    keywords: ["solid", "solidjs", "solid-icons"],
    readmeSearchPhrase:
      "Tree-shakeable 24px outline, solid, and duotone SVG icons for Solid",
  }),
  npm({
    id: "preact",
    lucide: ["lucide-preact"],
    label: "Preact",
    lang: "tsx",
    framework: true,
    packageName: "vadivam-preact",
    directory: "packages/vadivam-preact",
    dynamicIcon: { export: "named" },
    description:
      "Pixel-perfect 24px outline, solid, and duotone icon components for Preact with tree-shakeable imports.",
    keywords: ["preact", "preact-icons"],
    readmeSearchPhrase:
      "Tree-shakeable 24px outline, solid, and duotone SVG icons for Preact",
  }),
  npm({
    id: "astro",
    lucide: ["@lucide/astro"],
    label: "Astro",
    lang: "astro",
    framework: true,
    packageName: "vadivam-astro",
    directory: "packages/vadivam-astro",
    dynamicIcon: { export: "default" },
    description:
      "Pixel-perfect 24px outline, solid, and duotone icon components for Astro with tree-shakeable imports.",
    keywords: ["astro", "astro-icons", "astro-components"],
    readmeSearchPhrase:
      "Tree-shakeable 24px outline, solid, and duotone SVG icons for Astro",
  }),
  npm({
    id: "angular",
    lucideManual: {
      "lucide-angular":
        "vadivam-angular uses one standalone directive per icon",
      "@lucide/angular":
        "vadivam-angular uses one standalone directive per icon",
    },
    label: "Angular",
    lang: "ts",
    framework: true,
    packageName: "vadivam-angular",
    directory: "packages/vadivam-angular",
    dynamicIcon: { export: "named", directive: "vadivamDynamicIcon" },
    description:
      "Pixel-perfect 24px outline, solid, and duotone icon directives for Angular with tree-shakeable imports.",
    keywords: ["angular", "angular-icons"],
    readmeSearchPhrase:
      "Tree-shakeable 24px outline, solid, and duotone SVG icon directives for Angular",
  }),
  npm({
    id: "qwik",
    label: "Qwik",
    lang: "tsx",
    framework: true,
    packageName: "vadivam-qwik",
    directory: "packages/vadivam-qwik",
    dynamicIcon: {
      lookup:
        'No DynamicIcon in vadivam-qwik; look icons up in the `icons` registry from "vadivam-qwik" after validating the name.',
    },
    description:
      "Pixel-perfect 24px outline, solid, and duotone icon components for Qwik with tree-shakeable imports.",
    keywords: ["qwik", "qwik-icons"],
    readmeSearchPhrase:
      "Tree-shakeable 24px outline, solid, and duotone SVG icons for Qwik",
  }),
  npm({
    id: "lit",
    label: "Lit",
    lang: "ts",
    framework: true,
    packageName: "vadivam-lit",
    directory: "packages/vadivam-lit",
    dynamicIcon: { export: "named" },
    description:
      "Pixel-perfect 24px outline, solid, and duotone icon templates for Lit with tree-shakeable imports.",
    keywords: ["lit", "lit-html", "web-components"],
    readmeSearchPhrase:
      "Tree-shakeable 24px outline, solid, and duotone SVG icons for Lit",
  }),
  {
    id: "flutter",
    label: "Flutter",
    lang: "dart",
    framework: true,
    packageName: "vadivam",
    registry: "pub",
    directory: "packages/vadivam-flutter",
    dynamicIcon: {
      lookup:
        "VadivamIcons.all[name] returns the icon data or null. Referencing it keeps every icon in the build.",
    },
    releaseName: "vadivam for Flutter",
    versionFile: "packages/vadivam-flutter/pubspec.yaml",
    versionPattern: /^version: (.+)$/m,
    versionLine: (version) => `version: ${version}`,
  },
  {
    id: "compose",
    label: "Compose",
    title: "Jetpack Compose",
    lang: "kotlin",
    framework: true,
    packageName: "com.praveenjuge:vadivam-compose",
    registry: "maven",
    directory: "packages/vadivam-compose",
    dynamicIcon: {
      lookup:
        "VadivamIcons.byName(name) returns the ImageVector or null. Calling it keeps every icon in the app.",
    },
    versionFile: "packages/vadivam-compose/gradle.properties",
    versionPattern: /^VERSION_NAME=(.+)$/m,
    versionLine: (version) => `VERSION_NAME=${version}`,
  },
  {
    id: "swift",
    label: "SwiftUI",
    lang: "swift",
    framework: true,
    packageName: "vadivam-swift",
    registry: "swift",
    directory: "packages/vadivam-swift",
    dynamicIcon: {
      lookup:
        "VadivamIconData(named: name) returns the icon data or nil. Calling it keeps every icon in the app.",
    },
  },
  npm({
    id: "mcp",
    label: "MCP server",
    packageName: "vadivam-mcp",
    directory: "packages/vadivam-mcp",
    description:
      "MCP server for AI agents to search Vadivam's 24px outline, solid, and duotone icons and get SVG or framework code.",
    keywords: ["mcp", "mcp-server", "model-context-protocol", "ai-agents"],
    readmeSearchPhrase:
      "An MCP server for searching 24px outline, solid, and duotone icons",
  }),
];

export const targets = Object.freeze(
  published.map((target) => ({
    ...target,
    documentation: `/docs/${target.id}`,
  })),
);

export const registryNames = Object.freeze({
  npm: "npm",
  pub: "pub.dev",
  maven: "Maven Central",
  swift: "Swift Package Manager",
});

const registryPages = {
  npm: (packageName) => `https://www.npmjs.com/package/${packageName}`,
  pub: (packageName) => `https://pub.dev/packages/${packageName}`,
  maven: (packageName) =>
    `https://central.sonatype.com/artifact/${packageName.replace(":", "/")}`,
  swift: (packageName) => `https://github.com/praveenjuge/${packageName}`,
};

export function registryUrl({ registry, packageName }) {
  return registryPages[registry](packageName);
}

export function releaseLink(target) {
  return `[${target.releaseName ?? target.packageName.split(":").pop()}](${registryUrl(target)})`;
}

export const targetsById = Object.freeze(
  Object.fromEntries(targets.map((target) => [target.id, target])),
);

export const npmPackages = targets.filter(
  (target) => target.registry === "npm",
);

// Swift packages take their version from a Git tag.
export const versionedNativePackages = targets.filter(
  (target) => target.versionFile,
);

export const frameworks = targets.filter((target) => target.framework);

export const siteUrl = "https://vadivam.praveenjuge.com";
export const repositoryUrl = "https://github.com/praveenjuge/vadivam";

export const mcpServerManifest = "packages/vadivam-mcp/server.json";

export const releaseManifests = [
  "package.json",
  ...npmPackages.map(({ directory }) => `${directory}/package.json`),
  "apps/figma-plugin/package.json",
];

export const packageMetadata = {
  author: "Praveen Juge",
  bugs: { url: `${repositoryUrl}/issues` },
  homepage: siteUrl,
  license: "MIT",
  repositoryUrl: `git+${repositoryUrl}.git`,
  sharedKeywords: [
    "icons",
    "svg",
    "outline-icons",
    "solid-icons",
    "duotone-icons",
    "icon-library",
    "icon-pack",
    "24px",
    "tree-shakeable",
    "open-source",
    "vadivam",
  ],
};
