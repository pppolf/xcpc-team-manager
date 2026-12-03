<template>
  <div class="dashboard-container">
    <el-card shadow="never" class="welcome-card">
      <div class="welcome-header">
        <div>
          <span class="season-label">{{ data.currentSeason || 'XCPC' }} 赛季</span>
          <h2>你好，{{ userStore.userInfo?.realName || '队员' }}</h2>
          <p>集中查看队员概况、训练计划与协会官网认证荣誉。</p>
        </div>
        <el-icon class="welcome-icon"><Trophy /></el-icon>
      </div>
      <div class="quick-links">
        <el-button type="primary" @click="$router.push('/admin/training/list')"
          >进入训练中心</el-button
        ><el-button @click="$router.push('/admin/member/list')">查看队员</el-button
        ><el-button @click="$router.push('/admin/awards')">我的认证荣誉</el-button>
      </div>
    </el-card>
    <el-alert v-if="error" :title="error" type="warning" :closable="false" class="section-gap"
      ><el-button link @click="loadData">重新加载</el-button></el-alert
    >
    <div class="stats-grid section-gap" v-loading="loading">
      <el-card v-for="item in statCards" :key="item.label" shadow="hover" class="stat-card"
        ><span>{{ item.label }}</span
        ><strong :class="item.tone">{{ item.value.toLocaleString() }}</strong></el-card
      >
    </div>
    <el-row :gutter="20" class="section-gap">
      <el-col :xs="24" :md="15">
        <el-card shadow="never" class="section-card">
          <template #header
            ><div class="section-header">
              <strong>队员概况</strong
              ><span>现役 {{ data.activeMembers }} 人 · 退役 {{ data.retiredMembers }} 人</span>
            </div></template
          >
          <div class="team-grid">
            <div>
              <span>现役一队</span><strong>{{ data.firstTeam }}<small>人</small></strong>
            </div>
            <div>
              <span>现役二队</span><strong>{{ data.secondTeam }}<small>人</small></strong>
            </div>
          </div>
          <p class="muted">现役队员占比</p>
          <el-progress
            :percentage="
              data.totalMembers ? Math.round((data.activeMembers / data.totalMembers) * 100) : 0
            "
            :stroke-width="10"
          />
        </el-card>
        <el-card shadow="never" class="section-card section-gap">
          <template #header
            ><div class="section-header">
              <strong>近期训练</strong
              ><el-button link type="primary" @click="$router.push('/admin/training/list')"
                >全部训练</el-button
              >
            </div></template
          >
          <el-empty
            v-if="!loading && !data.recentTrainings.length"
            description="暂无训练计划"
            :image-size="70"
          />
          <button
            v-for="training in data.recentTrainings"
            :key="training._id"
            class="training-row"
            @click="$router.push(`/admin/training/${training._id}`)"
          >
            <div class="training-copy">
              <strong>{{ training.title }}</strong
              ><span
                >{{ platformName(training.platform) }} · {{ training.problemCount }} 题 ·
                {{ formatDate(training.startTime) }}</span
              >
            </div>
            <el-tag size="small" effect="plain">{{ trainingStatus(training) }}</el-tag>
          </button>
        </el-card>
      </el-col>
      <el-col :xs="24" :md="9"
        ><el-card shadow="never" class="section-card honors-card"
          ><template #header
            ><div class="section-header">
              <strong>我的官网认证荣誉</strong
              ><el-button link type="primary" @click="$router.push('/admin/awards')"
                >查看全部</el-button
              >
            </div></template
          ><AssociationHonors compact /></el-card
      ></el-col>
    </el-row>
  </div>
</template>
<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { Trophy } from '@element-plus/icons-vue'
import { useUserStore } from '@/stores/user'
import { getDashboardStatsApi, type DashboardStats } from '@/api'
import type { Training } from '@/api/training'
import { formatDate } from '@/utils/helps'
import AssociationHonors from '@/components/AssociationHonors.vue'
const userStore = useUserStore()
const loading = ref(false)
const error = ref('')
const data = ref<DashboardStats>({
  totalMembers: 0,
  activeMembers: 0,
  retiredMembers: 0,
  firstTeam: 0,
  secondTeam: 0,
  totalProblems: 0,
  totalTrainings: 0,
  recentTrainings: [],
  currentSeason: '',
})
const statCards = computed(() => [
  { label: '集训队总人数', value: data.value.totalMembers, tone: 'blue' },
  { label: '现役队员', value: data.value.activeMembers, tone: 'green' },
  { label: '训练计划', value: data.value.totalTrainings, tone: 'violet' },
  { label: '全队总题量', value: data.value.totalProblems, tone: 'orange' },
])
const platformNames: Record<string, string> = {
  VJUDGE: 'Vjudge',
  NOWCODER: '牛客',
  CWNUOJ: '学校 OJ',
  ASSOCIATION_BOARD: '协会官网外榜',
  LOCAL: '手动录入',
}
const platformName = (platform: string) => platformNames[platform] || platform
const trainingStatus = (training: Pick<Training, 'startTime' | 'duration'>) => {
  const start = new Date(training.startTime).getTime()
  return Date.now() < start
    ? '未开始'
    : Date.now() >= start + training.duration * 1000
      ? '已结束'
      : '进行中'
}
const loadData = async () => {
  loading.value = true
  error.value = ''
  try {
    data.value = await getDashboardStatsApi()
  } catch {
    error.value = '控制台数据暂时无法加载，请稍后重试。'
  } finally {
    loading.value = false
  }
}
onMounted(loadData)
</script>
<style scoped>
.dashboard-container {
  min-width: 0;
}
.welcome-card {
  border: 1px solid #e7edf7;
  background: linear-gradient(120deg, #f0f6ff, #fff);
}
.welcome-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
}
.welcome-header h2 {
  color: #24354d;
  font-size: 25px;
  margin: 12px 0 8px;
}
.welcome-header p,
.muted {
  color: #909399;
  font-size: 13px;
  line-height: 1.6;
}
.season-label {
  color: #5a7fae;
  font-size: 12px;
  letter-spacing: 1px;
}
.welcome-icon {
  color: #80ace7;
  font-size: 70px;
  flex-shrink: 0;
}
.quick-links {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 18px;
}
.quick-links .el-button {
  margin-left: 0;
}
.section-gap {
  margin-top: 20px;
}
.stats-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 16px;
}
.stat-card span {
  color: #909399;
  font-size: 13px;
  display: block;
}
.stat-card strong {
  display: block;
  font-size: 30px;
  margin-top: 14px;
}
.blue {
  color: #409eff;
}
.green {
  color: #36a86b;
}
.violet {
  color: #8b6bc7;
}
.orange {
  color: #d89a28;
}
.section-card {
  border: 1px solid #edf0f6;
}
.section-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}
.section-header strong {
  font-size: 15px;
  color: #303133;
}
.section-header span {
  font-size: 12px;
  color: #909399;
}
.team-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}
.team-grid > div {
  background: #f7f9fc;
  border-radius: 10px;
  padding: 16px;
}
.team-grid span {
  color: #909399;
  font-size: 13px;
}
.team-grid strong {
  color: #303133;
  display: block;
  font-size: 26px;
  margin-top: 8px;
}
.team-grid small {
  font-size: 12px;
  font-weight: 400;
  margin-left: 6px;
}
.training-row {
  width: 100%;
  border: 0;
  border-bottom: 1px solid #f0f2f7;
  background: #fff;
  display: flex;
  align-items: center;
  justify-content: space-between;
  text-align: left;
  gap: 14px;
  padding: 16px 0;
  cursor: pointer;
}
.training-row:last-child {
  border-bottom: 0;
}
.training-copy {
  min-width: 0;
}
.training-copy strong {
  display: block;
  color: #303133;
  overflow-wrap: anywhere;
  font-size: 14px;
}
.training-copy span {
  display: block;
  color: #909399;
  font-size: 12px;
  margin-top: 8px;
}
.training-row:hover strong {
  color: #409eff;
}
@media (max-width: 900px) {
  .stats-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .honors-card {
    margin-top: 20px;
  }
}
@media (max-width: 480px) {
  .welcome-icon {
    display: none;
  }
  .welcome-header h2 {
    font-size: 21px;
  }
  .stats-grid {
    gap: 10px;
  }
  .stat-card strong {
    font-size: 25px;
  }
}
</style>
