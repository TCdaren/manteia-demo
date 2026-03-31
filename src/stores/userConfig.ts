import {defineStore} from 'pinia';
import {cookie} from "@/utils/storage/auth";
import {Local} from "@/utils/storage/storage";

/**
 * 用户信息管理
 * */

export const useUserConfig = defineStore('userConfig', {
    state: (): UserConfig => ({
        token: '',
        userInfo: {
            nickName: '',
            avatar: '',
            userId: undefined,
            sex: '',
            uuid: '',
        },
        roles: [],
        permission: [],
        dict: [],
    }),
    actions: {
        setToken(token: string) {
            this.token = token;
        },
        setUserInfo(userInfo: any) {
            this.userInfo = userInfo;
        },
        setRoles(roles: any[]) {
            this.roles = roles;
        },
        setPermission(permission: any[]) {
            this.permission = permission;
        },
        setDict(dict: any[]) {
            this.dict = dict;
        },
        /** 登录 **/
        login(params: any) {
            return new Promise(async (resolve, reject) => {
                try {
                    // const res = await login(params)
                    // cookie.setToken(res.token)
                    // this.setToken(res.token)
                    // resolve(res)
                } catch (err) {
                    reject(err)
                }
            })
        },
        /** 获取用户信息 **/
        async getInfo() {
            return new Promise(async (resolve, reject) => {
                try {
                    // const res = await getInfo()
                    // const {user, roles, permission, dict} = res
                    // const {avatar, nickName, userId, sex, limId} = user
                    // if (Array.isArray(roles) && roles.length > 0) {
                    //     this.setRoles(roles)
                    //     this.setPermission(permission)
                    // } else {
                    //     this.setRoles(['ROLE_DEFAULT'])
                    // }
                    // this.setUserInfo({
                    //     nickName,
                    //     uuid: limId,
                    //     avatar,
                    //     sex,
                    //     userId
                    // })
                    // this.setDict(switchDic(dict))
                    // resolve(res)
                } catch (err) {
                    reject(err)
                }
            })
        },
        /** 退出系统 **/
        logout() {
            return new Promise(async (resolve, reject) => {
                try {
                    const res = await logout()
                    cookie.removeToken()
                    // Local.clear()
                    resolve(res)
                } catch (err) {
                    reject(err)
                }
            })
        },
    }
})

/** 字段转换 **/
function switchDic(dict: object) {
    const dictResult = []
    for (let key in dict) {
        dictResult[key] = []
        for (let item of dict[key]) {
            dictResult[key].push({
                id: parseInt(item.dictValue),
                name: item.dictLabel
            })
        }
    }
    return dictResult
}
