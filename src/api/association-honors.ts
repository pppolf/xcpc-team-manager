import http from '@/utils/http'

export interface AssociationHonor {
  id: string
  name: string
  levelName: string
  levelType: string
  rankType: string
  awardDate: string
  source: string
}
export interface AssociationHonors {
  linked: boolean
  websiteUserId?: string
  account?: string
  profileUrl: string | null
  honors: AssociationHonor[]
}
export const getAssociationHonorsApi = (localUserId: string) =>
  http.get<AssociationHonors>(`/users/${encodeURIComponent(localUserId)}/association-honors`)
