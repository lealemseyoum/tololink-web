import { registerBlock } from "./registry";
import ButtonRender from "./blocks/button/Render.vue";
import DividerRender from "./blocks/divider/Render.vue";
import HeadingRender from "./blocks/heading/Render.vue";
import LinkListRender from "./blocks/link_list/Render.vue";
import ProfileRender from "./blocks/profile/Render.vue";

// One line per block type. Schemas, defaults and versions live in the backend registry.
registerBlock("profile", { render: ProfileRender });
registerBlock("heading", { render: HeadingRender });
registerBlock("button", { render: ButtonRender });
registerBlock("link_list", { render: LinkListRender });
registerBlock("divider", { render: DividerRender });

export { default as PageView } from "./PageView.vue";
export { buttonHref, MissingLinkError, type BlockEnv, type RenderMode } from "./context";
export { registerBlock, registeredBlockTypes, resolveBlock, type BlockComponents } from "./registry";
export { PAGE_WIDTHS, themeVars } from "./theme";
export * from "./types";
