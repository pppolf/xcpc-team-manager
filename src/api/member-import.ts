import http from '@/utils/http'

export interface MemberImportRow {
  rowNumber: number
  realName: string
  studentId: string
  grade: string
  tsize: string
  status: 'new' | 'update' | 'error'
  message: string
}

export interface MemberImportResult {
  insertedCount: number
  updatedCount: number
}

export const downloadMemberTemplateApi = () => http.getBlob('/users/batch/template')

export const previewMemberImportApi = (file: File) =>
  http.postWorkbook<{ rows: MemberImportRow[] }>('/users/batch/preview', file)

export const importMembersApi = (file: File) =>
  http.postWorkbook<MemberImportResult>('/users/batch/import', file)
