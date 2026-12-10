import "@quasar/extras/material-icons/material-icons.css";
import { createLocalPagesHost, TololinkPages } from "@tololink-pages/editor-plugin";
import { Dialog, Notify, Quasar } from "quasar";
import "quasar/src/css/index.sass";
import { createApp } from "vue";
import App from "./App.vue";
import { installPageFonts } from "./fonts";
import { router } from "./router";
import "./styles/standalone.css";

/**
 * The standalone editor: a thin shell around the plugin, the way a host app installs it. It
 * owns what a host owns (Quasar and its brand, the router, the layout, body styles) and keeps
 * pages in this browser through the local PagesHost. ToloLink does the same with its own host.
 */
installPageFonts();
createApp(App)
  .use(Quasar, {
    plugins: { Notify, Dialog },
    // Editor UI colours of the standalone app; a host app uses its own brand.
    config: { brand: { primary: "#2346C8", secondary: "#0E7C66", accent: "#C2410C", positive: "#1E8E3E", negative: "#C62828", warning: "#B26A00" } },
  })
  .use(TololinkPages, { host: createLocalPagesHost() })
  .use(router)
  .mount("#app");
