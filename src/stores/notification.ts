import { defineStore } from 'pinia'
import { ref, watch } from 'vue'
import { sessionToken, sessionVersion } from '@/utils/session'
import { getNotificationsApi } from '@/api/notification'
import type { NotificationItem } from '@/api/notification'

export const useNotificationStore = defineStore('notification', () => {
  const list = ref<NotificationItem[]>([])
  const unreadCount = ref(0)
  let timer: number | undefined = undefined
  let generation = 0
  let fetching = false

  // 拉取数据
  const fetch = async () => {
    if (!sessionToken.value || fetching) return
    const currentGeneration = generation
    const currentVersion = sessionVersion.value
    fetching = true
    try {
      const res = await getNotificationsApi()
      if (
        currentGeneration !== generation ||
        currentVersion !== sessionVersion.value ||
        !sessionToken.value
      )
        return
      list.value = res.list
      unreadCount.value = res.unreadCount
    } catch (e) {
      if (currentGeneration === generation && currentVersion === sessionVersion.value)
        console.error(e)
    } finally {
      if (currentGeneration === generation) fetching = false
    }
  }

  // 开始轮询 (每30秒)
  const startPolling = () => {
    if (!sessionToken.value) return
    fetch() // 立即执行一次
    if (!timer) {
      timer = setInterval(fetch, 30000)
    }
  }

  // 停止轮询 (退出登录时调用)
  const stopPolling = () => {
    generation++
    fetching = false
    if (timer) {
      clearInterval(timer)
      timer = undefined
    }
    list.value = []
    unreadCount.value = 0
  }

  watch(sessionVersion, stopPolling, { flush: 'sync' })
  return { list, unreadCount, fetch, startPolling, stopPolling }
})
