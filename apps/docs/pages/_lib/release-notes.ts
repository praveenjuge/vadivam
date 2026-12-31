export interface ReleaseSummary {
  title: string;
  details: string;
  icons: string[];
}

const maintenance = /^(chore|ci|build|test)(\([^)]*\))?: /;
const prefix = /^[a-z]+(\([^)]*\))?: /;
const listed = 6;

const sentence = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const plural = (count: number) => `${count} icon${count === 1 ? "" : "s"}`;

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
    return Array.from(
      line?.[1]?.matchAll(/`([^`]+)`/g) ?? [],
      ([, name]) => name!,
    );
  };
  const added = iconsUnder("Added");
  const updated = iconsUnder("Updated");
  const removed = iconsUnder("Removed");
  const counts = [
    added.length > 0 && `${plural(added.length)} added`,
    updated.length > 0 && `${plural(updated.length)} updated`,
    removed.length > 0 && `${plural(removed.length)} removed`,
  ].filter((part) => part !== false);

  const icons = [...added, ...updated, ...removed];
  const names =
    icons.length > listed
      ? `${icons.slice(0, listed).join(", ")} and ${icons.length - listed} more`
      : icons.join(", ");
  const [headline, ...others] = headlines;
  const parts = [
    counts.length > 0 && `${sentence(counts.join(", "))}: ${names}.`,
    ...others.map((title) => `${title}.`),
  ].filter((part) => part !== false);
  return {
    title:
      headline ?? (sentence(counts.join(", ")) || "Package and docs updates"),
    details: parts.join(" "),
    icons,
  };
}
