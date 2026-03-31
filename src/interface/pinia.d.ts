/**
 * pinia 类型定义
 */

/** 主题样式设置 **/
declare interface ThemeConfig {
    /** 主题色 **/
    color: string,
    /** 设备模式：pc 或 pe **/
    layoutMode: 'pc' | 'pe',
    /** 昼夜模式 **/
    isDark: boolean,
    /** 浏览器整体全屏模式：false-不全屏，true-全屏 **/
    fullScreen: boolean,
    /** 网页全屏模式：false-不全屏，true-全屏 **/
    webScreen: boolean,
}

/** 通用设置 **/
declare interface CommonConfig {
    /** 禁用按钮 **/
    disButton: boolean,
    /** 登录弹窗开启 **/
    loginOpen: boolean,
    /** 登录弹窗类型，login-登录，register-注册，resetPassword-忘记密码 **/
    loginType: 'login' | 'register' | 'resetPassword'
}

/** 用户信息管理 **/
declare interface UserConfig {
    /** token令牌 **/
    token: string,
    /** 用户信息 **/
    userInfo: {
        /** 昵称 **/
        nickName: string,
        /** 头像 **/
        avatar: string,
        /** 用户id **/
        userId: number | undefined
        /** 性别 **/
        sex: string,
        /** 用户唯一标识 **/
        uuid: string,
    },
    /** 性别 **/
    roles: string[],
    /** 权限列表 **/
    permission: string[],
    /** 字典信息 **/
    dict: any[],
}

//routeList的类型
interface routerObjInterface {
    path: string,
    name: string,
    title: string,
}

/** 路由设置 **/
declare interface RouteConfig {
    /** 所有路由，tags用 **/
    routes: object[],
    /** 所有路由的name,path,title，将树形路由拍平 **/
    routeList: routerObjInterface[],
    /** pc路由，菜单用 **/
    menuRoutes: object[],
    /** 所有vue文件实例，用于追踪页面 **/
    components: any,
}

/** 标签设置 **/
declare interface TagConfig {
    /** 展示渲染的tags **/
    visitedViews: any[],
    /** 缓存的tags **/
    cachedViews: object[],
}
