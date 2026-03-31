import axios from 'axios';
import {cookie} from "@/utils/storage/auth";
import errorCode from "@/utils/tips/errorCode";

/** axios 实例 **/
const service = axios.create({
    baseURL: 'http://localhost:8080',
    timeout: 5000,
    headers: {'Content-Type': 'application/json;charset=utf-8'},
})
/** 请求拦截器 **/
service.interceptors.request.use(config => {
        // 是否需要设置 token
        let token = cookie.getToken()
        if (token) {
            (<any>config.headers).common['Authorization'] = `Bearer ${token}`
        }
        //get请求中将参数拼接在地址中
        if (config.method === 'get' && config.params) {
            let url: string = config.url + '?'
            for (let propName of Object.keys(config.params)) {
                const value = config.params[propName]
                let part = encodeURIComponent(propName) + '='
                if (value != null) {//因为null的typeof是object
                    if (typeof value === 'object') {
                        for (let key of Object.keys(value)) {
                            let params: string = `${propName}[${key}]`
                            let subPart: string = encodeURIComponent(params) + '='
                            url += subPart + encodeURIComponent(value[key]) + '&'
                        }
                    } else {
                        url += part + encodeURIComponent(value) + '&'
                    }
                }
            }
            url = url.slice(0, -1)
            config.params = {}
            config.url = url
        }
        return config;
    },
    (error) => {
        // 对请求错误做些什么
        return Promise.reject(error);
    }
)

/** 相应拦截器 **/
const errCommonMsg = '服务器开小差啦，请刷新后重试，多次异常请联系管理员'
service.interceptors.response.use((res) => {
        //未设置状态码则默认为成功状态
        const code = res.data.code || 200
        const msg = errorCode[code] || res.data.msg || errorCode['default']
        switch (code) {
            case 200:
                return Promise.resolve(res.data)
            case 401:
                return Promise.reject('error')
            case 500:
                return Promise.reject(new Error(msg))
            default:
                return Promise.reject('error')
        }
    },
    error => {
        if (axios.isCancel(error)) {
            return new Promise(() => {
            })
        }
        let msg = error + ''
        if (msg == "Network Error") {
            msg = "系统连接异常";
        } else if (msg.includes("timeout")) {
            msg = "系统请求超时";
        } else if (msg.includes("Request failed with status code")) {
            msg = "系统" + msg.substr(msg.length - 2) + "异常";
        }
        console.error(`err：`, msg)
        return Promise.reject(error)
    }
)

export default service
