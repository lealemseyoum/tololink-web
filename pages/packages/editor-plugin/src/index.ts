/**
 * @tololink-pages/editor-plugin: the Pages editor for a host Vue app.
 *
 *   import { TololinkPages, pagesRoutes } from "@tololink-pages/editor-plugin";
 *   import "@tololink-pages/editor-plugin/style.css";
 *   import "@tololink-pages/editor-plugin/fonts.css";
 *
 *   app.use(TololinkPages, { host: myPagesHost });
 *   const { inLayout, fullScreen } = pagesRoutes();
 *
 * See docs/embedding.md.
 */
import "./styles/editor.css";

export type * from "./contract";
export { TololinkPages, type PagesPluginOptions } from "./plugin";
export { pagesRoutes, EDITOR_TABS, type EditorTab, type PagesRoutes, type PagesRoutesOptions } from "./routes";
export { createLocalPagesHost, type LocalPagesHostOptions } from "./hosts/local";

/** This package's version, for a host's "about" screen or logs. */
export const VERSION: string = __PAGES_VERSION__;
