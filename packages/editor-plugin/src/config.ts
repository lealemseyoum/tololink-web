import { inject, type InjectionKey } from "vue";
import type { PagesHost } from "./contract";

/** The route names the Pages screens navigate by; see routes.ts. */
export interface RouteNames {
  list: string;
  templates: string;
  setup: string;
  edit: string;
}

export const DEFAULT_ROUTE_NAME_PREFIX = "pages-";

export function routeNames(prefix: string = DEFAULT_ROUTE_NAME_PREFIX): RouteNames {
  return { list: `${prefix}list`, templates: `${prefix}templates`, setup: `${prefix}setup`, edit: `${prefix}edit` };
}

/** What the plugin provides to every Pages screen. */
export interface PagesConfig {
  host: PagesHost;
  names: RouteNames;
}

export const PAGES_CONFIG: InjectionKey<PagesConfig> = Symbol("tololink-pages");

export function usePages(): PagesConfig {
  const config = inject(PAGES_CONFIG, null);
  if (!config) throw new Error("The Pages screens need the plugin: app.use(TololinkPages, { host }).");
  return config;
}
