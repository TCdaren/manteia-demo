
let arr = [
    {
        path: '/home',
        name: 'Home',
        component: () => import('@/pages/home/index.vue'),
        meta: {
            title: '首页',
            icon: 'el-icon-home',
            noCache: false,
            affix: true,
        }
    },
]

export const staticRoutes: any[] = [
    {
        path: '/',
        name: '/',
        component: () => import('@/layouts/index.vue'),
        redirect: '/home',
        meta: {
            noCache: false,
            icon: 'el-icon-home',
            title: '首页',
        },
        children: [
            {
                path: '/home',
                name: 'Home',
                component: () => import('@/pages/home/index.vue'),
                meta: {
                    title: '首页',
                    icon: 'el-icon-home',
                    noCache: false,
                    affix: true,
                }
            },
        ]
    },
]