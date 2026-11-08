// src/stores/user.ts
import { defineStore } from 'pinia'
import { computed, ref, watch } from 'vue'
import type { User } from '@/types/user'
import { getUserProfileApi } from '@/api/index'
import {
  sessionToken,
  sessionVersion,
  setSessionToken,
  clearSession,
  syncSessionFromStorage,
} from '@/utils/session'
import { useNotificationStore } from './notification'

export const useUserStore = defineStore('user', () => {
  // 1. 初始化时，优先从 localStorage 获取 Token
  const token = sessionToken
  const userInfo = ref<User | null>(null)
  watch(
    sessionVersion,
    () => {
      userInfo.value = null
    },
    { flush: 'sync' },
  )

  // 2. 设置 Token (登录成功时调用)
  const setToken = (newToken: string) => {
    setSessionToken(newToken)
  }

  // 3. 设置用户信息
  const setUser = (user: User) => {
    userInfo.value = user
  }

  const isAdmin = computed(() => {
    if (!userInfo.value) return false
    const adminRoles = ['Teacher', 'Captain', 'Vice-Captain', 'Student-Coach']
    return adminRoles.includes(userInfo.value.role)
  })

  // 4. 异步获取用户信息 (刷新页面时调用)
  let pendingProfile: { version: number; promise: Promise<void> } | undefined
  const fetchUserInfo = async () => {
    syncSessionFromStorage()
    if (!token.value) return
    const currentVersion = sessionVersion.value
    const currentToken = token.value
    if (pendingProfile?.version === currentVersion) return pendingProfile.promise
    const promise = (async () => {
      try {
        const user = await getUserProfileApi()
        if (sessionVersion.value !== currentVersion || token.value !== currentToken) return
        userInfo.value = user
      } catch (error) {
        if (sessionVersion.value === currentVersion && token.value === currentToken) logout()
        throw error
      } finally {
        if (pendingProfile?.version === currentVersion) pendingProfile = undefined
      }
    })()
    pendingProfile = { version: currentVersion, promise }
    return promise
  }

  // 5. 退出登录
  const logout = () => {
    clearSession()
    userInfo.value = null
    pendingProfile = undefined
    useNotificationStore().stopPolling()
  }

  return {
    token,
    userInfo,
    setToken,
    setUser,
    fetchUserInfo,
    logout,
    isAdmin,
  }
})
