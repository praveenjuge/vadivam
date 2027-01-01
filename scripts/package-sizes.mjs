/** The most each npm package may take once installed, in MB, and its files. */
export const sizeLimits = Object.freeze({
  vadivam: { installed: 36, files: 36_000 },
  "vadivam-react": { installed: 12.5, files: 14_500 },
  "vadivam-react-native": { installed: 12.5, files: 14_500 },
  "vadivam-vue": { installed: 12.5, files: 14_500 },
  "vadivam-svelte": { installed: 16, files: 29_000 },
  "vadivam-solid": { installed: 12.5, files: 14_500 },
  "vadivam-preact": { installed: 12.5, files: 14_500 },
  "vadivam-astro": { installed: 14.5, files: 14_500 },
  "vadivam-angular": { installed: 21, files: 14_500 },
  "vadivam-qwik": { installed: 12.5, files: 14_500 },
  "vadivam-lit": { installed: 12.5, files: 14_500 },
  "vadivam-mcp": { installed: 7.5, files: 20 },
});

export function assertPackageSize({ name, unpackedSize, entryCount }) {
  const limit = sizeLimits[name];
  if (!limit)
    throw new Error(`${name}: add a limit to scripts/package-sizes.mjs`);
  const installed = unpackedSize / 1e6;
  if (installed > limit.installed || entryCount > limit.files)
    throw new Error(
      `${name}: ${installed.toFixed(1)} MB in ${entryCount} files is over its limit of ${limit.installed} MB and ${limit.files} files. Make it smaller, or raise the limit in scripts/package-sizes.mjs if the growth is worth it.`,
    );
}
