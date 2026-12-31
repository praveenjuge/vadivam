import { createHash } from "node:crypto";

export const iconDataDir = "icon-data";

const hashedFile = (name, data) => {
  const contents = JSON.stringify(data);
  const hash = createHash("sha256").update(contents).digest("hex").slice(0, 10);
  return { path: `${iconDataDir}/${name}.${hash}.json`, contents };
};

// Each icon sits in its rarest category, so big categories don't swallow the specific ones.
export function groupIcons(icons, categories) {
  const counts = new Map();
  for (const icon of icons)
    for (const id of icon.categories) counts.set(id, (counts.get(id) ?? 0) + 1);
  const groups = new Map(
    categories
      .toSorted((left, right) => left.title.localeCompare(right.title))
      .map(({ id, title }) => [
        id,
        { id, title, count: counts.get(id) ?? 0, icons: [] },
      ]),
  );
  for (const icon of icons) {
    const [rarest] = icon.categories.toSorted(
      (left, right) => counts.get(left) - counts.get(right),
    );
    if (!groups.has(rarest)) throw new Error(`${icon.name} has no category`);
    groups.get(rarest).icons.push(icon);
  }
  return [...groups.values()].filter((group) => group.icons.length > 0);
}

const pathsByName = (icons) =>
  Object.fromEntries(
    icons.map((icon) => [
      icon.name,
      icon.iconNode.map(([, attributes]) => attributes.d),
    ]),
  );

export function iconDataFiles(icons, categories) {
  const groups = groupIcons(icons, categories).map((group) => ({
    ...group,
    outline: hashedFile(`outline-${group.id}`, pathsByName(group.icons)),
    solid: hashedFile(
      `solid-${group.id}`,
      pathsByName(
        group.icons.map((icon) => {
          if (!icon.solid) throw new Error(`${icon.name} has no solid twin`);
          return { name: icon.name, iconNode: icon.solid.iconNode };
        }),
      ),
    ),
  }));
  const searchIndex = hashedFile("search", {
    categories: Object.fromEntries(
      categories.map(({ id, title }) => [id, title]),
    ),
    groups: Object.fromEntries(
      groups.map(({ id, outline, solid }) => [
        id,
        { outline: `/${outline.path}`, solid: `/${solid.path}` },
      ]),
    ),
    icons: groups.flatMap((group) =>
      group.icons.map((icon) => [
        icon.name,
        icon.tags,
        icon.categories.join(" "),
        group.id,
      ]),
    ),
  });
  return { searchIndex, groups };
}
