import { registerBlock } from "./registry";
import ButtonRender from "./blocks/button/Render.vue";
import ContactRender from "./blocks/contact/Render.vue";
import DividerRender from "./blocks/divider/Render.vue";
import HeadingRender from "./blocks/heading/Render.vue";
import ImageRender from "./blocks/image/Render.vue";
import LinkListRender from "./blocks/link_list/Render.vue";
import ProfileRender from "./blocks/profile/Render.vue";
import SaveContactRender from "./blocks/save_contact/Render.vue";
import ShareRender from "./blocks/share/Render.vue";
import SocialRender from "./blocks/social/Render.vue";
import TextRender from "./blocks/text/Render.vue";

// One line per block type. Schemas, defaults and versions are in @tololink-pages/core.
registerBlock("profile", { render: ProfileRender });
registerBlock("heading", { render: HeadingRender });
registerBlock("text", { render: TextRender });
registerBlock("image", { render: ImageRender });
registerBlock("button", { render: ButtonRender });
registerBlock("link_list", { render: LinkListRender });
registerBlock("contact", { render: ContactRender });
registerBlock("social", { render: SocialRender });
registerBlock("divider", { render: DividerRender });
registerBlock("save_contact", { render: SaveContactRender });
registerBlock("share", { render: ShareRender });

export { default as PageView } from "./PageView.vue";
export { assetUrl, imageAttrs, linkHref, MissingLinkError, telHref, type BlockEnv, type ImageAttrs, type RenderMode } from "./context";
export { FONT_FILES, FONT_STACKS, fontFaceCss, fontFamilyFor, type FontFamily, type FontFile } from "./fonts";
export { registerBlock, registeredBlockTypes, resolveBlock, type BlockComponents } from "./registry";
export { onColour, PAGE_WIDTHS, themeVars } from "./theme";
export * from "./types";
