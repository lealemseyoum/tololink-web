import '@fontsource/roboto/400.css';
import '@fontsource/roboto/500.css';
import '@fontsource/roboto/700.css';
import { createPinia } from 'pinia';
import { createApp } from 'vue';

import App from './App.vue';
import './css/app.css';
import { installPages } from './plugins/pages';
import { installQuery } from './plugins/query';
import { createAppRouter } from './router';

const app = createApp(App);
const pinia = createPinia();
const router = createAppRouter(pinia);

app.use(pinia);
installQuery(app, router);
installPages(app, router);
app.use(router);
app.mount('#app');
