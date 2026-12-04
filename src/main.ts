import { createApp } from 'vue';
import { createVuetify } from 'vuetify';
import { VApp, VBtn, VDialog, VIcon, VPagination } from 'vuetify/components';
import { aliases, mdi } from 'vuetify/iconsets/mdi-svg';
import 'vuetify/styles';
import './styles.css';
import App from './App.vue';

const vuetify = createVuetify({
  components: { VApp, VBtn, VDialog, VIcon, VPagination },
  icons: { defaultSet: 'mdi', aliases, sets: { mdi } },
  theme: { defaultTheme: 'shelf', themes: { shelf: { dark: false, colors: {
    primary: '#345c43', background: '#f6f7f9', surface: '#ffffff',
    'on-surface': '#29313f', 'on-background': '#29313f',
  } } } },
  defaults: { VBtn: { variant: 'text', rounded: 'lg' } },
});
createApp(App).use(vuetify).mount('#app');
