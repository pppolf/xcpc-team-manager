import { createRouter, createWebHistory } from 'vue-router'
import { useUserStore } from '@/stores/user'
import { sessionVersion, syncSessionFromStorage } from '@/utils/session'
import NProgress from 'nprogress' // 可选：进度条
import 'nprogress/nprogress.css'

// 引入布局组件
import LoginView from '../views/LoginView.vue'

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: '/',
      redirect: '/login',
    },
    {
      path: '/login',
      name: 'login',
      component: LoginView,
    },
    {
      path: '/admin',
      component: () => import('@/views/DashboardView.vue'),
      meta: { requiresAuth: true },
      // 默认跳到控制台
      redirect: '/admin/overview',
      children: [
        // 1. 控制台
        {
          path: 'overview',
          name: 'Overview',
          component: () => import('@/views/dashboard/index.vue'),
          meta: { title: '控制台首页' },
        },
        {
          path: 'stats',
          name: 'Stats',
          component: () => import('@/views/stats/StatsView.vue'),
          meta: { title: 'CP Tracker' },
        },
        // 2. 队员管理 (包含子路由)
        {
          path: 'member',
          name: 'Member',
          redirect: '/admin/member/list', // 访问 /member 默认跳列表
          children: [
            {
              path: 'list',
              name: 'MemberList',
              component: () => import('@/views/member/MemberList.vue'),
              meta: { title: '队员列表' },
            },
            {
              path: 'retirement-apply',
              name: 'RetirementApply',
              component: () => import('@/views/member/RetirementApply.vue'),
              meta: { title: '退队申请' },
            },
            {
              path: 'retirement-approval',
              name: 'RetirementApproval',
              component: () => import('@/views/member/RetirementApproval.vue'),
              meta: { title: '退队审批' },
            },
            {
              path: 'import',
              name: 'MemberImport',
              component: () => import('@/views/member/MemberImport.vue'),
              meta: { title: '批量导入' },
            },
          ],
        },
        // 3. 训练管理
        {
          path: 'training',
          name: 'Training',
          redirect: '/admin/training/list',
          children: [
            {
              path: 'list',
              name: 'TrainingList',
              component: () => import('@/views/training/TrainingList.vue'),
              meta: { title: '训练列表' },
            },
            {
              path: ':id',
              name: 'TrainingDetail',
              component: () => import('@/views/training/TrainingDetail.vue'),
              meta: { title: '训练详情', hidden: true, activeMenu: '/admin/training/list' },
            },
          ],
          meta: { title: '训练管理' },
        },
        {
          path: 'my-scores',
          name: 'MyScores',
          component: () => import('@/views/scores/ScoresView.vue'),
          meta: { title: '我的成绩', scoreMemberOnly: true },
        },
        {
          path: 'score-management',
          name: 'ScoreManagement',
          component: () => import('@/views/scores/ScoresView.vue'),
          props: { manage: true },
          meta: { title: '成绩管理', scoreAdminOnly: true },
        },
        {
          path: 'awards',
          name: 'AssociationAwards',
          component: () => import('@/views/member/components/UserContestHistory.vue'),
          meta: { title: '官网认证荣誉' },
        },
        { path: 'contest/:pathMatch(.*)*', redirect: '/admin/awards' },
        { path: 'notice/:pathMatch(.*)*', redirect: '/admin/overview' },
        { path: 'honor/:pathMatch(.*)*', redirect: '/admin/overview' },
        // 7. 排行榜
        {
          path: 'rank',
          name: 'Rank',
          component: () => import('@/views/rank/RankList.vue'),
          meta: { title: '排行榜' },
        },
        {
          path: 'system',
          redirect: '/admin/system/settings',
          children: [
            {
              path: 'settings',
              name: 'SystemSettings',
              component: () => import('@/views/system/SystemSettings.vue'),
              meta: { title: '设置' },
            },
          ],
        },
        {
          path: 'profile',
          name: 'UserProfile',
          component: () => import('@/views/profile/UserProfile.vue'),
          meta: { title: '个人主页' },
        },
      ],
    },
  ],
})

router.beforeEach(async (to) => {
  NProgress.start()
  syncSessionFromStorage()
  const userStore = useUserStore()
  if (!userStore.token) return to.path === '/login' ? true : { path: '/login', replace: true }
  const currentVersion = sessionVersion.value
  if (!userStore.userInfo) {
    try {
      await userStore.fetchUserInfo()
    } catch {
      // A previous account's failed request must not log out a newer session.
      if (sessionVersion.value !== currentVersion && userStore.token) return false
      return { path: '/login', replace: true }
    }
  }
  if (sessionVersion.value !== currentVersion) return false
  if (!userStore.token || !userStore.userInfo) return { path: '/login', replace: true }
  if (
    (to.meta.scoreAdminOnly && (!userStore.isAdmin || userStore.userInfo.status !== 'Active')) ||
    (to.meta.scoreMemberOnly && userStore.userInfo.role === 'Teacher')
  ) return { path: '/admin/overview', replace: true }
  return to.path === '/login' ? { path: '/admin/overview', replace: true } : true
})

router.afterEach(() => {
  NProgress.done()
})
router.onError(() => NProgress.done())

export default router
