import "@quasar/extras/material-icons/material-icons.css";
import { Notify, Quasar } from "quasar";
import "quasar/src/css/index.sass";
import { createApp } from "vue";
import App from "./App.vue";
import { router } from "./router";

createApp(App).use(Quasar, { plugins: { Notify } }).use(router).mount("#app");
