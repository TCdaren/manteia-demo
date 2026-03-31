import {createRouter, createWebHistory, RouteLocationNormalized, RouterOptions, NavigationGuardNext} from 'vue-router';
import {staticRoutes} from "@/router/route";
import {cookie} from "@/utils/storage/auth";

import NProgress from 'nprogress';
import 'nprogress/nprogress.css';

const router = createRouter({
    history: createWebHistory(),//createWebHistory：history模式；createWebHashHistory：hash模式
    routes: staticRoutes, // `routes: routes` 的缩写
} as RouterOptions)

/** 路由加载前 **/
router.beforeEach(async (to, from, next) => {
    //进度条组件
    NProgress.configure({showSpinner: false})
    if (to.meta.title) NProgress.start()
    next()
})

/** 路由加载后 **/
router.afterEach(() => {
    NProgress.done()
})

export default router;
