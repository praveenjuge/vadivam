export const TABS = [
  "create",
  "replace",
  "arrange",
  "rename",
  "audit",
  "library",
] as const;

export type Tab = (typeof TABS)[number];

export function isTab(value: unknown): value is Tab {
  return (TABS as readonly unknown[]).includes(value);
}

export const COUNT_LIMITS = {
  batchSize: { label: "Batch size", initial: 20, max: 100 },
  columns: { label: "Columns", initial: 40, max: 100 },
} as const;

export type CountSetting = keyof typeof COUNT_LIMITS;

export interface PluginSettings extends Record<CountSetting, number> {
  tab: Tab;
}

export const DEFAULT_SETTINGS: PluginSettings = {
  batchSize: COUNT_LIMITS.batchSize.initial,
  columns: COUNT_LIMITS.columns.initial,
  tab: "create",
};

export function clampCount(
  setting: CountSetting,
  value: unknown,
): number | null {
  if (typeof value !== "number" || !Number.isInteger(value)) return null;
  return Math.min(COUNT_LIMITS[setting].max, Math.max(1, value));
}
