import http from '@/utils/http'

export interface ProblemSetterOption {
  _id: string
  realName: string
  studentId: string
  status: string
}

export interface Training {
  _id: string
  title: string
  practiceUrl?: string | null
  resolvedPracticeUrl?: string | null
  type: 'TRAINING' | 'ASSESSMENT'
  termId?: string | null
  resolvedTermId?: string | null
  termName?: string | null
  eventTermId?: string | null
  eventTermName?: string | null
  termAssignment?: 'manual' | 'automatic' | 'unassigned'
  problemSetterIds?: string[]
  problemSetters?: ProblemSetterOption[]
  platform: 'VJUDGE' | 'NOWCODER' | 'CWNUOJ' | 'ASSOCIATION_BOARD' | 'VP_SYSTEM' | 'LOCAL' | 'OTHER'
  vpContestUrl?: string
  vpProblems?: string[]
  vpIncludePractice?: boolean
  vpFrozen?: boolean
  vjudgeContestId?: string
  nowcoderContestId?: string
  cwnuojContestUrl?: string
  cwnuojContestId?: string
  cwnuojProblemIds?: number[]
  associationBoardId?: string
  associationBoardUrl?: string
  associationBoardProblems?: { id: string; name: string; score: number }[]
  associationBoardType?: string
  associationBoardScope?: 'team' | 'personal'
  associationBoardFrozen?: boolean
  lastSyncedAt?: string
  autoSyncDeadline?: string | null
  problemCount: number
  targetCount: number
  targetCountFirst?: number
  targetCountSecond?: number
  startTime: string
  duration: number
  ranklist: any[]
}

export const getTrainingListApi = (params?: {
  startDate?: string
  endDate?: string
  type?: Training['type']
  termId?: string
}) => http.get<Training[]>('/training', params)
export const isTrainingSyncPlatform = (platform: Training['platform']) =>
  ['VJUDGE', 'NOWCODER', 'CWNUOJ', 'ASSOCIATION_BOARD', 'VP_SYSTEM'].includes(platform)

export const updateTrainingSyncSettingsApi = (id: string, deadline: string | null) =>
  http.put<{ deadline: string | null }>(`/training/${id}/sync-settings`, { deadline })
export const getProblemSetterOptionsApi = (keyword: string) =>
  http.get<ProblemSetterOption[]>('/training/problem-setter-options', { keyword })
export const getTrainingDetailApi = (id: string) => http.get<Training>(`/training/${id}`)
export const createTrainingApi = (data: any) => http.post('/training', data, { timeout: 180000 })
export const refreshTrainingApi = (id: string) =>
  http.post<Training>(`/training/${id}/refresh`, undefined, { timeout: 180000 })
export const deleteTrainingApi = (id: string) => http.delete(`/training/${id}`)
export const updateTrainingApi = (id: string, data: any) =>
  http.put<Training>(`/training/${id}`, data, { timeout: 180000 })
export const getTrainingImportTemplateApi = (id: string) =>
  http.getBlob(`/training/${id}/import/template`)

export interface TrainingImportPreview {
  matched: number
  omitted: number
}

export const previewTrainingImportApi = (id: string, file: File) =>
  http.postWorkbook<TrainingImportPreview>(`/training/${id}/import/preview`, file)
export const importTrainingDataApi = (id: string, file: File) =>
  http.postWorkbook<Training>(`/training/${id}/import`, file)
