/**
 * cookies cookies，接口携带参数，用于存取token
 * @method setToken 设置token
 * @method getToken 获取token
 * @method removeToken 移除token
 */

import Cookies from 'js-cookie'

const TokenKey: string = 'Admin-Token'
export const cookie = {
    //token设置
    getToken() {
        return Cookies.get(TokenKey)
    },
    setToken(token: string) {
        return Cookies.set(TokenKey, token)
    },
    removeToken() {
        return Cookies.remove(TokenKey)
    },
}
