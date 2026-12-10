/**
 * The Pages screens, from the editor plugin: the list, template picker and setup step render
 * inside the dashboard layout; the editor is full screen with its own top bar and back arrow.
 * Route names: `pages-list`, `pages-templates`, `pages-setup`, `pages-edit`.
 */
import { pagesRoutes } from '@tololink-pages/editor-plugin';

export const { inLayout: pagesInLayout, fullScreen: pagesFullScreen } = pagesRoutes();
