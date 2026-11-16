import http from '@/utils/http'

export const getSeasonApi = () => {
  return http.get<{ season: string }>('/config/season')
}

export const setSeasonApi = (data: { season: string }) => {
  return http.post('/config/season', data)
}

export const forceSettleApi = () => {
  return http.post('/config/forceSettle')
}

export const recalculateRatingsApi = () => {
  return http.post('/config/recalculateRatings')
}

export const updatePasswordApi = (data: { oldPassword: string; newPassword: string }) => {
  return http.post('/users/update-password', data)
}

export const resetUserPasswordApi = (data: { userId: string; newPassword: string }) => {
  return http.post('/users/reset-password', data)
}

export type IntegrationKeyService = 'association' | 'cp-tracker' | 'vp-history'

export interface IntegrationKeysStatus {
  associationConfigured: boolean
  cpTrackerConfigured: boolean
  vpHistoryConfigured: boolean
}
export const getIntegrationKeysApi = () =>
  http.get<IntegrationKeysStatus>('/config/integration-keys')
export const setIntegrationKeyApi = (service: IntegrationKeyService, apiKey: string) =>
  http.post('/config/integration-keys', { service, apiKey })
