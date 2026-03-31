import { createApp } from 'vue'
import App from './App.vue'

import 'virtual:windi.css'

//pinia
import pinia from '@/stores/index';
//路由
import router from './router'
import components from '@/utils/others/components'


const app =createApp(App)

app.use(router)
app.use(pinia)
app.use(components)


app.mount('#app')
