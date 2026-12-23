import { createMcpHandler } from "@modelcontextprotocol/server";
import { createVadivamServer } from "./server.js";

export {
  createVadivamServer,
  instructions,
  renderIcon,
  usageFor,
} from "./server.js";
export {
  closestIconNames,
  findIcon,
  searchIcons,
  suggestIcons,
} from "./search.js";
export { categories, icons, version } from "./data.js";

export function createVadivamHttpHandler(options) {
  return createMcpHandler(() => createVadivamServer(), options);
}
