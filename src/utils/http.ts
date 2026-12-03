// src/utils/http.ts
import axios, {
  type AxiosInstance,
  type AxiosResponse,
  type InternalAxiosRequestConfig,
  CanceledError,
} from 'axios'
import { ElMessage } from 'element-plus'
import { sessionToken, sessionVersion, syncSessionFromStorage, returnToLogin } from './session'

interface SessionRequestConfig extends InternalAxiosRequestConfig {
  sessionVersion?: number
  sessionToken?: string
}
const isLoginRequest = (url?: string) =>
  ['/users/login', '/users/system-login', '/users/send-code'].includes(url || '')
const staleRequest = (config?: SessionRequestConfig) => {
  syncSessionFromStorage()
  return (
    config?.sessionVersion !== undefined &&
    (config.sessionVersion !== sessionVersion.value || config.sessionToken !== sessionToken.value)
  )
}

// 1. 创建 axios 实例
const service: AxiosInstance = axios.create({
  baseURL: '/api', // 后端地址
  timeout: 50000, // 超时时间
  headers: { 'Content-Type': 'application/json' },
})

// 2. 请求拦截器 (Request Interceptor)
service.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    // 从 localStorage 或 Pinia 获取 Token
    syncSessionFromStorage()
    const token = sessionToken.value
    const request = config as SessionRequestConfig
    request.sessionVersion = sessionVersion.value
    request.sessionToken = token

    if (token && config.headers && !isLoginRequest(config.url)) {
      // 按照 JWT 标准，添加 Bearer 头
      config.headers.Authorization = `Bearer ${token}`
    }
    return config
  },
  (error) => {
    return Promise.reject(error)
  },
)

// 3. 响应拦截器 (Response Interceptor)
service.interceptors.response.use(
  (response: AxiosResponse) => {
    if (staleRequest(response.config as SessionRequestConfig))
      return Promise.reject(new CanceledError('登录状态已改变，忽略旧请求'))
    // 这里的 response.data 就是后端返回的 JSON: { success, code, message, data }
    const res = response.data
    if (response.config.responseType === 'blob' && res instanceof Blob) {
      if (!res.type.includes('json') && !res.type.startsWith('text/html')) return res
      const message = '下载失败，请刷新后重试'
      ElMessage.error(message)
      return Promise.reject(new Error(message))
    }

    // 判断业务状态码 (假设 code === 200 为成功)
    if (res.code === 200 || res.success) {
      return res.data // ✅ 核心：直接返回 data，剥离外层包装
    } else {
      // 业务逻辑错误 (如密码错误)
      ElMessage.error(res.message || '业务错误')
      return Promise.reject(new Error(res.message || 'Error'))
    }
  },
  (error) => {
    if (staleRequest(error.config as SessionRequestConfig))
      return Promise.reject(new CanceledError('登录状态已改变，忽略旧请求'))
    // HTTP 状态码错误处理 (4xx, 5xx)
    const { response } = error
    if (isLoginRequest(error.config?.url)) {
      return Promise.reject(new Error(response?.data?.message || '登录服务暂时不可用，请稍后重试'))
    }
    if (response) {
      switch (response.status) {
        case 401:
          returnToLogin()
          break
        case 403:
          ElMessage.error(response.data.message || '拒绝访问')
          break
        case 404:
          ElMessage.error('请求资源未找到')
          break
        case 500:
          ElMessage.error('服务器内部错误')
          break
        default:
          ElMessage.error(response.data.message || '网络错误')
      }
    } else {
      ElMessage.error('网络连接超时或断开，(可能是爬虫超时或账号错误)')
    }
    return Promise.reject(error)
  },
)

// 4. 导出封装好的类型化请求方法
const http = {
  get<T>(url: string, params?: object): Promise<T> {
    return service.get(url, { params })
  },

  getBlob(url: string): Promise<Blob> {
    return service.get(url, { responseType: 'blob' })
  },

  postWorkbook<T>(url: string, file: File): Promise<T> {
    const form = new FormData()
    form.append('file', file)
    return service.post(url, form, { headers: { 'Content-Type': 'multipart/form-data' } })
  },

  post<T>(url: string, data?: object, timeout?: object): Promise<T> {
    return service.post(url, data, timeout)
  },

  put<T>(url: string, data?: object, config?: object): Promise<T> {
    return service.put(url, data, config)
  },

  delete<T>(url: string, params?: object): Promise<T> {
    return service.delete(url, { params })
  },

  // 也可以暴露原始 axios 实例以备不时之需
  instance: service,
}

export default http
