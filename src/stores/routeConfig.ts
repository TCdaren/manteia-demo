import {defineStore, storeToRefs} from 'pinia';
import {staticRoutes} from '@/router/route'

/**
 * 路由设置
 * */

export const useRouteConfig = defineStore('routeConfig', {
    state: (): RouteConfig => ({
        routes: [],
        routeList: [],
        menuRoutes: [],
        components:{},
    }),
    actions: {
        setRoutesList(routes: any) {

        },
        setSidebarRouters(routers: any) {
        },
        /** 登录前，请求后端路由数据 **/
        getBeforeLoginRoutes() {

        },
    }
})



// 路由中的meta对象
interface Meta {
    icon: string,
    noCache: boolean,
    title: string,
    fatherPath?: string
    hidden?: boolean,
}

// 获取路由的对象
interface routerMap {
    children?: Array<routerMap>,
    component: any,
    hidden?: boolean,
    isFrame: number,
    meta: Meta,
    name: string,
    path: string
}
