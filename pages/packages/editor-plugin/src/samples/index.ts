import { shallowRef } from "vue";
import type { SampleImage } from "./images.generated";

/**
 * The pictures that ship with the templates (scripts/sample-images.py). They are embedded in a
 * chunk that is only fetched when a template with pictures is shown, so the editor itself stays
 * small. Previews use them as data URLs; creating a page uploads them (see uploadSamples).
 */
let loading: Promise<Record<string, SampleImage>> | null = null;
export function loadSampleImages(): Promise<Record<string, SampleImage>> {
  loading ??= import("./images.generated").then((m) => m.SAMPLE_IMAGES);
  return loading;
}

const urls = shallowRef<Record<string, string>>({});
let started = false;
/** Sample picture id -> data URL, filled in once loaded; reactive. Call before showing a template. */
export function useSampleAssets(): typeof urls {
  if (!started) {
    started = true;
    void loadSampleImages().then((all) => {
      urls.value = Object.fromEntries(Object.entries(all).map(([id, img]) => [id, `data:${img.type};base64,${img.data}`]));
    });
  }
  return urls;
}

/** The picture as a File, built from its bytes (a fetch() of a data URL would be blocked by the dashboard's CSP). */
export function sampleFile(image: SampleImage): File {
  const binary = atob(image.data);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return new File([bytes], image.name, { type: image.type });
}
