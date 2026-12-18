import { defineConfig } from "blume";
import { cloudflare } from "blume/analytics";
import { cloudflare as cloudflareDeployment } from "blume/deploy";
import { filesystem, githubReleases } from "blume/sources";
import { siteUrl } from "../../scripts/packages.mjs";

const katagamiRound = {
  name: "Katagami Round",
  variants: [{ src: "./fonts/KatagamiRound-latin.woff2" }],
};

export default defineConfig({
  title: "Vadivam Icons",
  description:
    "Browse and copy pixel-perfect, open-source 24px outline icons for the web, React Native, Flutter, and Jetpack Compose.",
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
  redirects: [
    { from: "/icons", to: "/", status: 301 },
    { from: "/icon/:name", to: "/icons/:name", status: 301 },
  ],
  logo: {
    image: "/logo.svg",
    text: "",
  },
  navigation: {
    tabs: [
      { label: "Documentation", path: "/docs" },
      { label: "Changelog", path: "/changelog", href: "/changelog" },
    ],
  },
  footer: {
    links: [
      { label: "npm", href: "https://www.npmjs.com/package/vadivam" },
      {
        label: "Figma",
        href: "https://www.figma.com/community/file/1661416202515574840/vadivam-icons",
      },
      { label: "Iconify", href: "https://icon-sets.iconify.design/vadivam/" },
    ],
    socials: {
      x: "https://x.com/praveenjuge",
    },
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
      { href: "/docs/accessibility", label: "Accessibility", icon: "person-wheelchair-mobility" },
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
        "/": "Vadivam — 24px Outline Icons",
      },
    },
    x: { creator: "@praveenjuge", handle: "@praveenjuge" },
  },
  deployment: cloudflareDeployment({
    site: siteUrl,
  }),
  poweredBy: false,
  markdown: {
    externalLinks: true,
  },
  theme: {
    // Katagami Round (https://katagami.kevinliu.studio), subset to Latin. OFL, see fonts/OFL.txt.
    fonts: {
      display: katagamiRound,
      body: katagamiRound,
    },
  },
});
