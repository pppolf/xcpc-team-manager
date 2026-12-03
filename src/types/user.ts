// src/types/user.ts

// 1. 枚举类型
export type Gender = '男' | '女'
export type TShirtSize = 'S' | 'M' | 'L' | 'XL' | 'XXL' | 'XXXL' | 'XXXXL'
export type Role = 'Teacher' | 'Captain' | 'Student-Coach' | 'Member' | 'Vice-Captain'
export type Status = 'Active' | 'Retired'
export type TrainingTeam = 'First' | 'Second'

// 2. 子对象接口
export interface OjInfo {
  cf?: string
  at?: string
  nc?: string // 虽然这里是 string，但对应数据库可能是 string 类型的 ID
  lg?: string
  cwnuoj?: string
  vjudge?: string
}

export interface RatingInfo {
  website: number | null
  cwnuoj: number | null
  syncedAt?: string | null
}

export interface ojStats {
  codeforces: number
  atcoder: number
  nowcoder: number
  luogu: number
  cwnuoj: number
  lastUpdate?: string
}

// 3. 完整的用户接口 (对应数据库)
export interface User {
  _id?: string // 新增时没有 ID
  username: string // 必填
  password?: string // 前端不存明文，但表单需要
  realName: string // 必填
  college: string // 必填
  gender: Gender // 必填
  professional: string // 必填
  grade: string // 必填
  studentId: string // 必填
  phone: string // 必填
  idCard: string // 必填
  email: string // 必填
  tsize: TShirtSize // 必填
  role: Role // 必填
  status: Status // 必填
  trainingTeam?: TrainingTeam
  associationIdentity?: {
    userId: string
    account: string
    studentId: string
    verifiedAt: string
  }

  // 以下新增时不需要填，有默认值
  avatar: string
  ojInfo: OjInfo
  associationOjSyncedAt?: string | null
  problemNumber: number
  rating: number
  ratingInfo?: RatingInfo
  lastMonthSolved?: number
  createdAt?: string
  ojState?: ojStats
}

export type MemberWriteData = Omit<User, 'ojInfo' | 'associationIdentity' | 'associationOjSyncedAt' | 'rating' | 'ratingInfo'>

// 定义查询参数接口
export interface UserParams {
  account?: string
  page?: number
  pageSize?: number
  realName?: string
  college?: string
  grade?: string
  gender?: string
  role?: string
  status?: string
  trainingTeam?: string
  studentId?: string
  username?: string
  [key: string]: string | number | undefined // 允许索引访问
}

// 4. API 返回结构 (为了替代 any)
export interface ApiResponse<T = void> {
  success: boolean
  message?: string
  data?: T
}

export interface LoginResult {
  success: boolean
  user?: User
  message: string
}

export interface ActiveMemberExportRow {
  username: string
  realName: string
  gender: Gender | string
  college: string
  professional: string
  grade: string
  studentId: string
  phone: string
  idCard: string
  email: string
  tsize: TShirtSize | string
  role: Role | string
  status: Status | string
  trainingTeam?: TrainingTeam
  problemNumber: number
  ojInfo?: OjInfo
  ojStats?: Partial<ojStats>
}
