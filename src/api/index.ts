// src/api/index.ts
import http from '@/utils/http'
import type {
  ActiveMemberExportRow,
  MemberWriteData,
  OjInfo,
  Status,
  TrainingTeam,
  User,
  UserParams,
} from '@/types/user'
import type { CrawlerBatchResult, PageResult, ContestsParam, RefreshTarget } from '@/types/api' // 引入刚才定义的类型
import type { LeaderboardResponse } from '@/types/rating'

// 1. 获取成员列表
// 泛型指定为 User[]，那么返回值类型自动就是 Promise<User[]>
export const getMembersApi = (params?: UserParams) => {
  return http.get<PageResult<User>>('/users', params)
}

// 2. 登录接口
// 定义登录返回的数据结构 (包含 token)
export interface LoginResponse {
  user: User
  token: string
}

export const loginApi = (loginType: 'password' | 'code', account: string, credential: string) => {
  return http.post<LoginResponse>('/users/login', { loginType, account, credential })
}

export const systemLoginApi = (username: string, password: string) =>
  http.post<LoginResponse>('/users/system-login', { username, password })

export const sendLoginCodeApi = (email: string) => http.post<void>('/users/send-code', { email })

// 3. 新增成员
export const addMemberApi = (user: MemberWriteData) => {
  return http.post<void>('/users', user)
}

// 4. 批量导入
export const batchAddMembersApi = (users: MemberWriteData[]) => {
  return http.post<void>('/users/batch', users)
}

// 5. 删除成员
export const deleteMemberApi = (studentId: string) => {
  return http.delete<void>(`/users/${studentId}`)
}

// 6. 更新成员
export const updateMemberApi = (id: string, user: Partial<MemberWriteData>) => {
  return http.put<User>(`/users/${id}`, user)
}

export const batchUpdateMemberTeamApi = (userIds: string[], trainingTeam: TrainingTeam) => {
  return http.put<void>('/users/batch/team', { userIds, trainingTeam })
}

export interface BatchMemberUpdateResult {
  identifierType: 'studentId' | 'userId'
  requestedCount: number
  matchedCount: number
  modifiedCount: number
  unchangedCount: number
  notFound: string[]
  protected: string[]
  changedDuringUpdateCount: number
}

export const batchUpdateMembersApi = (data: {
  userIds?: string[]
  studentIds?: string[]
  status?: Status
  trainingTeam?: TrainingTeam
}) => http.put<BatchMemberUpdateResult>('/users/batch/membership', data)

export const exportActiveMembersApi = () => {
  return http.get<ActiveMemberExportRow[]>('/users/export/active')
}

export const getUserProfileApi = () => {
  return http.get<User>('/users/profile')
}

interface OjBindingsResult {
  ojInfo: OjInfo
  associationOjSyncedAt: string | null
}

export const syncMyOjBindingsApi = () =>
  http.post<OjBindingsResult>('/users/oj-bindings/sync')

export const saveMyVjudgeApi = (vjudge: string) =>
  http.put<OjBindingsResult>('/users/oj-bindings/vjudge', { vjudge })

export const getUserDetailApi = (id: string) => {
  return http.get<User>(`/users/${id}`)
}

/**
 * 上传头像
 * @param file 原生 File 对象
 */
export const uploadAvatarApi = (file: File) => {
  const formData = new FormData()
  formData.append('avatar', file)

  return http.post<User>('/users/avatar', formData, {
    headers: {
      'Content-Type': 'multipart/form-data',
    },
  })
}

// === 比赛/奖项 API ===

// 录入比赛记录
export const addContestRecordApi = (data: ContestsParam) => {
  return http.post<void>('/contests', data)
}

// 获取某人的比赛记录
export const getUserContestRecordsApi = (userId: string) => {
  return http.get(`/contests/user/${userId}`)
}

// 删除比赛记录
export const deleteContestRecordApi = (id: string) => {
  return http.delete<void>(`/contests/${id}`)
}

// === 爬虫 API ===

// 刷新刷题数
export const refreshUserSolvedApi = (userId: string) => {
  // 返回结构对应后端 CrawlerController 的 result
  return http.post<{ previous: number; current: number; increment: number; errors: string[] }>(
    '/crawler/refresh',
    {
      userId,
    },
  )
}

// 刷新全队刷题数
export const refreshAllMembersApi = () => {
  return http.post<CrawlerBatchResult>('/crawler/refresh-all', {}, { timeout: 0 })
}

// 获取刷新目标列表
export const getRefreshTargetsApi = () => {
  return http.get<RefreshTarget[]>('/crawler/targets')
}

// ========排行榜=======
// 获取排行榜
export const getLeaderboardApi = (season?: string) => {
  return http.get<LeaderboardResponse>('/rating/leaderboard', { season })
}

export interface DashboardStats {
  totalMembers: number
  activeMembers: number
  retiredMembers: number
  firstTeam: number
  secondTeam: number
  totalProblems: number
  totalTrainings: number
  currentSeason: string
  recentTrainings: {
    _id: string
    title: string
    platform: string
    type: string
    startTime: string
    duration: number
    problemCount: number
  }[]
}
export const getDashboardStatsApi = () => http.get<DashboardStats>('/dashboard/stats')
