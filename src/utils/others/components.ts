import Flex from '@/components/Flex/index.vue'
import Grid from '@/components/Grid/index.vue'


/** 全局组件注册 **/
export default {
    install: app => {
        app.component('Flex', Flex);
        app.component('Grid', Grid);
    }
}
