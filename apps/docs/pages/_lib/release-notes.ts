import { defaultStyle, isIconStyle, type IconStyle } from "./site";

export interface ReleaseSummary {
  title: string;
  details: string;
  icons: string[];
  /** The style to draw the icons in. */
  style: IconStyle;
  logos: string[];
}

// Case matters: "Solid" is the framework, "solid" the icon style.
const logoNames: [logo: string, name: RegExp][] = [
  ["swift", /\bSwift(UI)?\b/],
  ["react", /\bReact\b(?! Native)|vadivam-react\b(?!-)/i],
  ["vue", /\bVue\b/],
  ["svelte", /\bSvelte\b/],
  ["solid", /\bSolid\b(?=,| and |$)/],
  ["angular", /\bAngular\b/],
  ["astro", /\bAstro\b/],
  ["preact", /\bPreact\b/],
  ["qwik", /\bQwik\b/],
  ["lit", /\bLit\b/],
  ["flutter", /\bFlutter\b/],
  ["compose", /\bCompose\b/],
  ["html", /<vadivam-icon>/],
  ["figma", /\bFigma\b/],
  ["lucide", /\bLucide\b/],
  ["shadcn", /\bshadcn\b/],
  ["mcp", /\bMCP\b/],
  ["cloudflare", /\bCloudflare\b/],
  ["npm", /\bnpm\b/],
  ["bun", /\bBun\b/],
];

const maintenance = /^(chore|ci|build|test)(\([^)]*\))?: /;
const prefix = /^[a-z]+(\([^)]*\))?: /;
const listed = 6;

const sentence = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const plural = (count: number) => `${count} icon${count === 1 ? "" : "s"}`;

export const releaseLogos = logoNames.map(([logo]) => logo);

/** Reads a release's title and details from the notes that scripts/release-notes.mjs writes. */
export function summarizeRelease(notes: string): ReleaseSummary {
  const changes = Array.from(
    notes.matchAll(/^[*-] (.+?) by @(\S+) in https:/gm),
    ([, title, author]) => ({ title: title!, author: author! }),
  )
    .filter(({ author }) => !author.startsWith("dependabot"))
    .map(({ title }) => title);
  const headlines = [
    ...changes.filter((title) => !maintenance.test(title)),
    ...changes.filter((title) => maintenance.test(title)),
  ].map((title) => sentence(title.replace(prefix, "").replaceAll("&lt;", "<")));

  const iconsUnder = (label: string) => {
    const line = notes.match(new RegExp(`^- \\*\\*${label}:\\*\\* (.+)$`, "m"));
    const names = Array.from(
      line?.[1]?.matchAll(/`([^`]+)`/g) ?? [],
      ([, name]) => name!,
    );
    const [, more = 0] = line?.[1]?.match(/ and (\d+) more/) ?? [];
    const [, style] = line?.[1]?.match(/ \((\w+) only\)$/) ?? [];
    return { names, count: names.length + Number(more), style };
  };
  const added = iconsUnder("Added");
  const updated = iconsUnder("Updated");
  const removed = iconsUnder("Removed");
  const counts = [
    added.count > 0 && `${plural(added.count)} added`,
    updated.count > 0 &&
      `${plural(updated.count)} updated${updated.style ? ` in ${updated.style}` : ""}`,
    removed.count > 0 && `${plural(removed.count)} removed`,
  ].filter((part) => part !== false);

  const icons = [...added.names, ...updated.names, ...removed.names];
  const total = added.count + updated.count + removed.count;
  const names =
    total > listed
      ? `${icons.slice(0, listed).join(", ")} and ${total - listed} more`
      : icons.join(", ");
  const [headline, ...others] = headlines;
  const parts = [
    counts.length > 0 && `${sentence(counts.join(", "))}: ${names}.`,
    ...others.map((title) => `${title}.`),
  ].filter((part) => part !== false);
  const title =
    headline ?? (sentence(counts.join(", ")) || "Package and docs updates");
  return {
    title,
    details: parts.join(" "),
    icons,
    style: isIconStyle(updated.style) ? updated.style : defaultStyle,
    logos: logoNames
      .filter(([, name]) => name.test(title))
      .map(([logo]) => logo),
  };
}
