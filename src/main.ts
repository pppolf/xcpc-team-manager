// src/main.ts
import './assets/main.css'
import './utils/markdown'

import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'
import router from './router'
import { installSessionLifecycle } from './utils/session'

// 1. 引入 Element Plus 及其样式
import ElementPlus from 'element-plus'
import 'element-plus/dist/index.css'
// 2. 引入图标
import * as ElementPlusIconsVue from '@element-plus/icons-vue'

const app = createApp(App)
installSessionLifecycle()

app.use(createPinia())
app.use(router)
app.use(ElementPlus) // 3. 一定要注册插件

// 4. 注册所有图标
for (const [key, component] of Object.entries(ElementPlusIconsVue)) {
  app.component(key, component)
}

app.mount('#app')
