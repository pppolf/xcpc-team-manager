import http from '@/utils/http'

export interface TrainingTerm {
  _id: string
  termName: string
  startTime: string
  nextStartTime: string | null
  websiteTermId: string | null
}
export interface TermCatalog {
  terms: TrainingTerm[]
  lastSyncedAt: string | null
}
export interface TermInput {
  termName: string
  startTime: string
}
export const getTermsApi = () => http.get<TermCatalog>('/config/terms')
export const createTermApi = (data: TermInput) => http.post<TermCatalog>('/config/terms', data)
export const updateTermApi = (id: string, data: TermInput) =>
  http.put<TermCatalog>(`/config/terms/${encodeURIComponent(id)}`, data)
export const syncTermsApi = () =>
  http.post<TermCatalog & { syncedCount: number; addedCount: number; updatedCount: number }>(
    '/config/terms/sync',
    undefined,
    { timeout: 30000 },
  )
