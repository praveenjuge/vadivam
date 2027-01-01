import path from "node:path";
import { $ } from "bun";
import { styles } from "./icon-styles.mjs";
import { root } from "./lib/paths.mjs";
import { releaseLink, targets } from "./packages.mjs";

const packageLinks = new Map(
  targets.map((target) => [target.directory, releaseLink(target)]),
);

const sourceDirectories = Object.values(styles).map(
  (style) => style.sourceDirectory,
);
const styleOfFile = (file) =>
  Object.values(styles).find((style) =>
    file.startsWith(`${style.sourceDirectory}/`),
  );
// A change to a whole style would otherwise list every icon.
const listedNames = 50;
const releasePaths = [
  ...sourceDirectories,
  "packages",
  "apps/docs",
  "apps/figma-plugin",
  "apps/figma-shared",
  "README.md",
  "scripts",
  ".github/workflows",
];

const iconName = (file) => path.basename(file, ".svg");
const uniqueSorted = (values) => [...new Set(values)].sort();

export function summarizeReleaseDiff(diff) {
  const icons = { added: [], changed: [], removed: [] };
  const twinOnly = { added: [], removed: [] };
  const drawnStyles = new Set();
  const record = (kind, file) => {
    const style = styleOfFile(file);
    drawnStyles.add(style.id);
    (style !== styles.outline && kind !== "changed" ? twinOnly : icons)[
      kind
    ].push(iconName(file));
  };
  const changedFiles = [];
  for (const line of diff.split("\n").filter(Boolean)) {
    const [status, ...files] = line.split("\t");
    changedFiles.push(...files);
    const iconFiles = files.filter(
      (file) => styleOfFile(file) && file.endsWith(".svg"),
    );
    if (status.startsWith("R") && iconFiles.length === 2) {
      record("removed", iconFiles[0]);
      record("added", iconFiles[1]);
    } else if (status === "A") {
      for (const file of iconFiles) record("added", file);
    } else if (status === "D") {
      for (const file of iconFiles) record("removed", file);
    } else {
      for (const file of iconFiles) record("changed", file);
    }
  }
  for (const kind of ["added", "removed"]) {
    for (const name of twinOnly[kind])
      (icons[kind].includes(name) ? icons[kind] : icons.changed).push(name);
  }

  const surfaces = [];
  for (const [directory, link] of packageLinks) {
    if (
      changedFiles.some(
        (file) => file === directory || file.startsWith(`${directory}/`),
      )
    ) {
      surfaces.push(link);
    }
  }
  if (
    changedFiles.some(
      (file) => file === "README.md" || file.startsWith("apps/docs/"),
    )
  ) {
    surfaces.push("Documentation");
  }
  if (
    changedFiles.some(
      (file) =>
        file.startsWith("apps/figma-plugin/") ||
        file.startsWith("apps/figma-shared/"),
    )
  ) {
    surfaces.push("Figma plugin");
  }
  if (
    changedFiles.some(
      (file) =>
        file.startsWith("scripts/") || file.startsWith(".github/workflows/"),
    )
  ) {
    surfaces.push("Release and generation tooling");
  }

  return {
    icons: {
      added: uniqueSorted(icons.added),
      changed: uniqueSorted(icons.changed),
      removed: uniqueSorted(icons.removed),
    },
    onlyStyle: drawnStyles.size === 1 ? [...drawnStyles][0] : null,
    surfaces: uniqueSorted(surfaces),
  };
}

function formatNames(label, names, style) {
  if (!names.length) return null;
  const more = names.length - listedNames;
  const listed = names
    .slice(0, listedNames)
    .map((name) => `\`${name}\``)
    .join(", ");
  return `- **${label}:** ${listed}${more > 0 ? ` and ${more} more` : ""}${style ? ` (${style} only)` : ""}`;
}

export function renderReleaseNotes(summary, totalIcons, version) {
  const iconLines = [
    formatNames("Added", summary.icons.added),
    formatNames(
      "Updated",
      summary.icons.changed,
      summary.onlyStyle === styles.outline.id ? null : summary.onlyStyle,
    ),
    formatNames("Removed", summary.icons.removed),
  ].filter(Boolean);
  const iconSection = iconLines.length
    ? iconLines.join("\n")
    : "No icon source changes in this release.";
  const surfaces = summary.surfaces.length
    ? summary.surfaces.map((surface) => `- ${surface}`).join("\n")
    : "- Package metadata and release state only";

  const subject = version ? `Vadivam ${version} ships` : "Ships";
  return `${subject} ${totalIcons} Vadivam icons for the web, React Native, Flutter, Jetpack Compose, and SwiftUI.\n\n## Icons\n\n${iconSection}\n\n## Updated surfaces\n\n${surfaces}\n`;
}

// The docs changelog reads a title such as "Add <vadivam-icon>" as raw HTML.
export function escapeHtmlTags(markdown) {
  return markdown.replace(/(`+)[^\n]*?\1(?!`)|<(?=\/?[A-Za-z])/g, (match) =>
    match.startsWith("`") ? match : "&lt;",
  );
}

async function gitDiff(from, to) {
  const args = from
    ? [
        "diff",
        "--name-status",
        "--find-renames",
        `${from}..${to}`,
        "--",
        ...releasePaths,
      ]
    : ["show", "--pretty=", "--name-status", to, "--", ...releasePaths];
  return $`git ${args}`.cwd(root).text();
}

if (import.meta.main) {
  const [from = "", to = "HEAD", generatedNotesFile] = process.argv.slice(2);
  const totalIcons = [
    ...new Bun.Glob("*.svg").scanSync(
      path.join(root, styles.outline.sourceDirectory),
    ),
  ].length;
  const generated = generatedNotesFile
    ? escapeHtmlTags(await Bun.file(generatedNotesFile).text())
    : "";
  process.stdout.write(
    renderReleaseNotes(
      summarizeReleaseDiff(await gitDiff(from, to)),
      totalIcons,
      to,
    ) + (generated ? `\n${generated.trim()}\n` : ""),
  );
}
