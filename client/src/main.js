import { createApp } from 'vue';
import App from './App.vue';
import router from './router/index.js';
import { auth } from './stores/auth.js';
import { setUnauthorizedHandler } from './lib/api.js';
import './styles/main.css';

setUnauthorizedHandler(() => {
  auth.clear();
  router.replace({ name: 'login', query: { expired: '1' } });
});

createApp(App).use(router).mount('#app');
