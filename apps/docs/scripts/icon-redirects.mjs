import { icons } from "vadivam/manifest";
import aliases from "../../../metadata/lucide-aliases.json" with { type: "json" };

export function renamedIcons() {
  const drawn = new Set(icons.map((icon) => icon.name));
  return Object.fromEntries(
    Object.entries(aliases).filter(
      ([alias, name]) => drawn.has(name) && !drawn.has(alias),
    ),
  );
}
