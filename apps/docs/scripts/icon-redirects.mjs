// When Lucide renames an icon, the icon's old page keeps working: the docs
// Worker answers each deprecated name whose icon Vadivam draws with a 301 to
// the icon's current page. The Worker imports this as a Bun macro, so the map
// is computed when the Worker is bundled and only the map ships.
import { readFileSync } from "node:fs";
import { icons } from "vadivam/manifest";
import { metadataFiles } from "../../../scripts/lib/paths.mjs";
import { fromRoot } from "./paths.mjs";

/** Each deprecated icon name whose icon Vadivam draws, and that icon's current name. */
export function renamedIcons() {
  const aliases = JSON.parse(readFileSync(fromRoot(metadataFiles.aliases), "utf8"));
  const drawn = new Set(icons.map((icon) => icon.name));
  return Object.fromEntries(Object.entries(aliases).filter(([alias, name]) => drawn.has(name) && !drawn.has(alias)));
}
