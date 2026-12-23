import type { IconStyle } from "../../figma-shared/icons";

export type PluginToUiMessage =
  | { type: "ready" }
  | { type: "complete" }
  | {
      type: "confirm-replace";
      requestId: string;
      iconName: string;
      instanceCount: number;
    }
  | { type: "lucide-selection"; count: number }
  | { type: "error" };

export type UiToPluginMessage =
  | { type: "choose"; iconName: string; style: IconStyle }
  | { type: "confirm-replace"; requestId: string; accepted: boolean }
  | { type: "swap-lucide" };
