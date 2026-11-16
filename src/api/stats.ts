import http from '@/utils/http'

type TrackerResponse<T> =
  | { linked: false; profileUrl: null }
  | ({ linked: true; profileUrl: string } & T)

export interface StatsData {
  total: number
  last7Days: number
  last30Days: number
  thisYear: number
  difficultyStats: Record<string, number>
  calendarHeatmap: Record<string, { count: number }>
  calendarMaxDiff: Record<string, number>
  activityStats: ({ date: string } & Record<string, string | number | undefined>)[]
}

export interface SubmissionParams {
  page: number
  size: number
  userId?: string
  sources?: string
  problemId?: string
  title?: string
  minDiff?: number
  maxDiff?: number
  tags?: string
  startDate?: string
  endDate?: string
}

export interface SubmissionItem {
  displayProblemId?: string
  platform: string
  problemId: string
  remoteId: string
  title: string
  link: string
  solveTime: string
  difficulty: number
  rawDifficulty: string
  tags?: string[]
}

export interface TableData {
  list: SubmissionItem[]
  total: number
}

export const getChartDataApi = (period: string, userId?: string) =>
  http.get<TrackerResponse<StatsData>>('/stats/charts', { period, userId: userId || undefined })

// 获取表格数据
export const getSubmissionListApi = (params: SubmissionParams) =>
  http.get<TrackerResponse<TableData>>('/stats/records', params)
