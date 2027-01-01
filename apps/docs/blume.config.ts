import { defineConfig } from "blume";
import { cloudflare } from "blume/analytics";
import { cloudflare as cloudflareDeployment } from "blume/deploy";
import { filesystem, githubReleases } from "blume/sources";
import { repositoryUrl, siteUrl } from "../../scripts/packages.mjs";

// Subset to Latin. OFL, see fonts/OFL.txt.
const garamond = {
  name: "EB Garamond",
  fallback: "serif" as const,
  variants: [
    { src: "./fonts/EBGaramond-latin.woff2", weight: "400..800" },
    {
      src: "./fonts/EBGaramond-Italic-latin.woff2",
      weight: "400..800",
      style: "italic" as const,
    },
  ],
};
const inter = {
  name: "Inter",
  variants: [{ src: "./fonts/Inter-latin.woff2", weight: "100..900" }],
};

const codeTheme = {
  name: "vadivam",
  type: "dark" as const,
  fg: "#ffffff",
  bg: "#232a35",
  settings: [
    { settings: { foreground: "#ffffff", background: "#232a35" } },
    {
      scope: ["comment", "punctuation.definition.comment"],
      settings: { foreground: "#aab1bd" },
    },
    {
      scope: [
        "keyword",
        "storage",
        "entity.name.tag",
        "support.type.property-name",
      ],
      settings: { foreground: "#ffde21" },
    },
    // Operators and arrows are keywords too, and would drown out the words.
    { scope: ["keyword.operator"], settings: { foreground: "#ffffff" } },
  ],
};

export default defineConfig({
  title: "Vadivam Icons",
  description:
    "Browse and copy pixel-perfect, open-source 24px icons in outline, solid and duotone for the web, React Native, Flutter, Jetpack Compose, and SwiftUI.",
  analytics: [cloudflare({ token: "aab722c0300445d9b5c73b06de1a4fc6" })],
  content: {
    sources: [
      filesystem({ root: "docs", prefix: "docs" }),
      githubReleases({
        prefix: "changelog",
        owner: "praveenjuge",
        repo: "vadivam",
      }),
    ],
  },
  lastModified: "git",
  changelog: {
    description:
      "Read every Vadivam release with version-specific icon additions, package updates, documentation improvements, and tooling changes.",
  },
  redirects: [{ from: "/icon/:name", to: "/icons/:name", status: 301 }],
  logo: {
    image: "/logo.svg",
    text: "",
  },
  navigation: {
    tabs: [
      { label: "All Icons", path: "/icons" },
      { label: "Docs", path: "/docs" },
      { label: "Changelog", path: "/changelog", href: "/changelog" },
      { label: "GitHub", path: "/github", href: repositoryUrl },
    ],
  },
  github: {
    owner: "praveenjuge",
    repo: "vadivam",
    dir: "apps/docs",
  },
  search: {
    popular: [
      { href: "/docs/installation", label: "Installation", icon: "download" },
      { href: "/docs/usage", label: "Usage & styling", icon: "palette" },
      {
        href: "/docs/accessibility",
        label: "Accessibility",
        icon: "person-wheelchair-mobility",
      },
      { href: "/docs/dynamic-icons", label: "Dynamic icons", icon: "shuffle" },
      { href: "/docs/react", label: "React", icon: "code" },
      { href: "/docs/core", label: "SVG and JavaScript", icon: "file-code" },
      { href: "/docs/figma-plugin", label: "Figma plugin", icon: "frame" },
      { href: "/docs/design-guide", label: "Design guide", icon: "pen-tool" },
      {
        href: "/docs/contributing",
        label: "Contributing",
        icon: "git-pull-request",
      },
    ],
  },
  agents: {
    skills: "./skills",
    contentSignals: {
      search: true,
      aiInput: true,
      aiTrain: true,
    },
  },
  seo: {
    og: {
      titles: {
        "/": "Vadivam — 24px Outline, Solid and Duotone Icons",
      },
    },
    x: { creator: "@praveenjuge", handle: "@praveenjuge" },
  },
  deployment: cloudflareDeployment({
    site: siteUrl,
  }),
  poweredBy: false,
  markdown: {
    code: { icons: false, theme: { light: codeTheme, dark: codeTheme } },
    externalLinks: true,
  },
  theme: {
    accent: { light: "#232a35", dark: "#f3f1ea" },
    fonts: {
      display: garamond,
      body: inter,
    },
  },
});
