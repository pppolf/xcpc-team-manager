import http from '@/utils/http'
import type { TrainingTerm } from './terms'

export type ReviewStatus = 'scored' | 'absent' | 'excused' | 'exempt' | 'makeup' | 'invalidated'
export type PracticeSourceStatus = 'available' | 'unlinked' | 'unavailable'

const practiceSourceLabels = {
  available: '',
  unlinked: '尚未绑定协会官网账号',
  unavailable: '协会官网刷题数据暂不可用',
} satisfies Record<PracticeSourceStatus, string>
export const practiceSourceLabel = (status: PracticeSourceStatus) => practiceSourceLabels[status]

export interface ScoreReview {
  status: ReviewStatus
  solved?: number
  penalty?: number
  note?: string
}

interface EventInfo {
  id: string
  title: string
  startTime: string
  duration: number
  problemCount: number
}

interface ItemScore {
  status: ReviewStatus | 'upcoming' | 'pending'
  points: number | null
  solved: number | null
  penalty: number | null
  reason: string
  review: ScoreReview | null
}

export interface TrainingScore extends EventInfo, ItemScore {
  team: string
  target: number
  isProblemSetter: boolean
}

export interface MemberScore {
  id: string
  realName: string
  studentId: string
  team: string
}

export interface ScoreDetailData {
  member: MemberScore
  total: number
  totalMax: number
  provisional: boolean
  training: {
    points: number | null
    average: number | null
    counted: number
    pending: number
    items: TrainingScore[]
  }
  practice: {
    sourceStatus: PracticeSourceStatus
    points: number | null
    effectiveCount: number | null
    syncedCount: number | null
    byPlatform: { platform: string; count: number | null }[]
    review: ScoreReview | null
  }
  assessment: ItemScore & {
    rawPoints: number | null
    rank: number | null
    participants: number
    awaitingSync: number
    event: EventInfo | null
  }
}

export interface ScoreRow {
  member: MemberScore
  total: number
  totalMax: number
  rank: number
  trainingPoints: number | null
  practicePoints: number | null
  practiceCount: number | null
  practiceSourceStatus: PracticeSourceStatus
  assessmentPoints: number | null
  assessmentRank: number | null
}

interface ScoreCatalog {
  terms: TrainingTerm[]
  term: TrainingTerm | null
  weights: { training: number; practice: number; assessment: number }
  practiceTarget: number
}

export interface ScoreManagementData extends ScoreCatalog {
  assessments: EventInfo[]
  mainAssessmentId: string | null
  rows: ScoreRow[]
}

export interface ReviewInput {
  kind: 'training' | 'assessment' | 'practice'
  itemId: string
  title: string
  maxSolved?: number
  review: ScoreReview | null
  solved: number | null
  penalty?: number | null
}

const params = (termId?: string) => (termId ? { termId } : undefined)
export const getMyScores = (termId?: string) =>
  http.get<ScoreCatalog & { detail: ScoreDetailData | null }>('/scores/me', params(termId))
export const getManagedScores = (termId?: string) =>
  http.get<ScoreManagementData>('/scores/manage', params(termId))
export const getManagedScore = (userId: string, termId: string) =>
  http.get<ScoreDetailData>(`/scores/manage/${userId}`, params(termId))
export const setScoreAssessment = (termId: string, eventId: string) =>
  http.put('/scores/assessment', { termId, eventId })
export const saveScoreReview = (
  termId: string,
  userId: string,
  itemId: string,
  review: ScoreReview | null,
) =>
  http.put(`/scores/manage/${userId}/reviews/${itemId}`, {
    termId,
    ...(review || { status: null }),
  })

export const displayPoints = (value: number | null) => (value === null ? '—' : value.toFixed(2))
export const displayPracticeCount = (value: number | null) => (value === null ? '—' : `${value} 题`)
export const displayTeam = (team: string) =>
  team === 'First' ? '一队' : team === 'Second' ? '二队' : '—'
