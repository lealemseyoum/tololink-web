import "@quasar/extras/material-icons/material-icons.css";
import { Notify, Quasar } from "quasar";
import "quasar/src/css/index.sass";
import { createApp, h } from "vue";
import Editor from "./Editor.vue";
import type { EditorHost } from "./host";
import { createHttpHost, httpHostConfigFromLocation } from "./hosts/http";
import { createLocalHost } from "./hosts/local";

/**
 * The editor is a standalone web app. Opened with `#api=…&page=…&token=…` it edits that page
 * through the host's API; opened bare it runs against a local demo host (localStorage).
 */
function chooseHost(): EditorHost {
  const config = httpHostConfigFromLocation(window.location);
  if (config) {
    // Keep the token out of the address bar, history and screenshots.
    history.replaceState(null, "", window.location.pathname + window.location.search);
    return createHttpHost(config);
  }
  const template = new URLSearchParams(window.location.search).get("template") ?? "bio_classic";
  const host = createLocalHost({ templateId: template });
  if (new URLSearchParams(window.location.search).has("reset")) host.reset(template);
  return host;
}

const host = chooseHost();
createApp({ render: () => h(Editor, { host }) })
  .use(Quasar, { plugins: { Notify } })
  .mount("#app");
