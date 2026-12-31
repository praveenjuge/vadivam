import { pascalCase } from "./icon-styles.mjs";

const joined = (separator, ...parts) => parts.filter(Boolean).join(separator);

export function styleEntry(packageName, style) {
  return joined("/", packageName, style.entryDirectory);
}

export function angularSelectorPrefix(style) {
  return `vadivam${pascalCase(style.entryDirectory)}`;
}

export function iconsOwner(style) {
  return `Vadivam${pascalCase(style.entryDirectory)}Icons`;
}

export function camelIconName(componentName) {
  return componentName[0].toLowerCase() + componentName.slice(1);
}

export function composePackage(style) {
  return joined(".", "com.praveenjuge.vadivam.icons", style.entryDirectory);
}

export function shadcnItemPath(name, style) {
  return joined("/", "r", style.entryDirectory, `${name}.json`);
}
