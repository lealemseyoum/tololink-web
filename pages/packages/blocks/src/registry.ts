import type { Component } from "vue";

/**
 * Frontend half of the block registry. The backend owns each block's schema, defaults,
 * versions and the page types allowed to use it (GET /api/v1/pages/catalog); the
 * frontend only maps a block type id to its components.
 */
export interface BlockComponents {
  /** Public rendering, used by the render worker (SSR) and the editor preview. */
  render: Component;
  /** Optional custom property editor; without it the editor builds a form from the JSON Schema. */
  editor?: Component;
}

const registry = new Map<string, BlockComponents>();

export function registerBlock(type: string, components: BlockComponents): void {
  if (registry.has(type)) throw new Error(`block type ${type} is already registered`);
  registry.set(type, components);
}

/** Unknown types return undefined: the renderer skips them, the editor shows a placeholder. */
export function resolveBlock(type: string): BlockComponents | undefined {
  return registry.get(type);
}

export function registeredBlockTypes(): string[] {
  return [...registry.keys()].sort();
}
