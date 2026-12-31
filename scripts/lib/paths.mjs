import path from "node:path";

export const root = path.resolve(import.meta.dir, "../..");

export const metadataFiles = Object.freeze({
  lucide: "metadata/lucide.json",
  aliases: "metadata/lucide-aliases.json",
  rankings: "metadata/lucide-rankings.json",
  duotoneHints: "metadata/duotone-hints.json",
  solidHints: "metadata/solid-hints.json",
});

export const docsPublicDirectory = path.join(root, "apps/docs/public");
export const shadcnRegistryDirectory = path.join(docsPublicDirectory, "r");

export const readJson = (file) => Bun.file(path.join(root, file)).json();
