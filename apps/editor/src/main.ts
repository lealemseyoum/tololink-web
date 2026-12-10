import "@quasar/extras/material-icons/material-icons.css";
import { Dialog, Notify, Quasar } from "quasar";
import "quasar/src/css/index.sass";
import { createApp } from "vue";
import App from "./App.vue";
import { installPageFonts } from "./fonts";
import { router } from "./router";
import "./styles/app.css";

installPageFonts();
createApp(App)
  .use(Quasar, {
    plugins: { Notify, Dialog },
    // Editor UI colours; published pages use their own theme (packages/blocks/src/styles/pages.css).
    config: { brand: { primary: "#2346C8", secondary: "#0E7C66", accent: "#C2410C", positive: "#1E8E3E", negative: "#C62828", warning: "#B26A00" } },
  })
  .use(router)
  .mount("#app");
