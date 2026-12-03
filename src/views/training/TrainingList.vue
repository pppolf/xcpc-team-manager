<template>
  <div class="training-list-container">
    <el-card shadow="never">
      <div class="training-header mb-4">
        <h2>🏋️ 训练中心</h2>
        <el-button v-if="userStore.isAdmin" type="primary" icon="Plus" @click="handleCreate">
          新建训练
        </el-button>
      </div>

      <el-form class="training-filter" label-position="top" @submit.prevent="loadData">
        <el-form-item label="所属计分学期">
          <el-select
            v-model="termId"
            :loading="loadingTerms"
            :disabled="loadingTerms"
            filterable
            @change="loadData"
          >
            <el-option label="全部学期" value="" />
            <el-option
              v-for="term in terms"
              :key="term._id"
              :label="term.termName"
              :value="term._id"
            />
            <el-option label="未归属学期" value="unassigned" />
          </el-select>
        </el-form-item>
        <el-form-item label="训练类型">
          <el-select v-model="trainingType" @change="loadData">
            <el-option label="全部类型" value="" />
            <el-option label="考核赛" value="ASSESSMENT" />
            <el-option label="日常训练" value="TRAINING" />
          </el-select>
        </el-form-item>
        <el-form-item label="起始时间">
          <el-date-picker
            v-model="startDate"
            type="datetime"
            placeholder="选择起始时间"
            @change="loadData"
          />
        </el-form-item>
        <el-form-item label="截止时间">
          <el-date-picker
            v-model="endDate"
            type="datetime"
            placeholder="选择截止时间"
            @change="loadData"
          />
        </el-form-item>
        <el-form-item class="filter-actions">
          <el-button type="primary" native-type="submit" :loading="loading">查询</el-button>
          <el-button @click="resetFilter">重置</el-button>
        </el-form-item>
      </el-form>
      <div class="filter-tip">
        计分学期、类型与时间可组合筛选；起止时间按实际举办时间查询，可只选择一端。
      </div>
      <el-alert v-if="termsError" type="warning" :title="termsError" :closable="false" class="mb-4">
        <el-button link type="primary" @click="loadTerms">重新加载学期</el-button>
      </el-alert>
      <el-empty v-if="!loading && !loadingTerms && !list.length" description="当前筛选条件下暂无训练记录" />
      <el-row :gutter="20" v-loading="loading || loadingTerms">
        <el-col :xs="24" :sm="12" :md="8" v-for="item in list" :key="item._id" class="mb-4">
          <el-card
            shadow="hover"
            class="training-card"
            @click="$router.push(`/admin/training/${item._id}`)"
          >
            <div class="card-header">
              <el-tag :type="item.type === 'TRAINING' ? 'success' : 'danger'" effect="dark">
                {{ item.type === 'TRAINING' ? '日常训练' : '考核赛' }}
              </el-tag>
              <el-tag effect="plain" v-if="item.platform === 'VJUDGE'">Vjudge</el-tag>
              <el-tag effect="plain" type="warning" v-if="item.platform === 'NOWCODER'"
                >牛客</el-tag
              >
              <el-tag effect="plain" type="success" v-if="item.platform === 'CWNUOJ'"
                >协会 OJ</el-tag
              >
              <el-tag effect="plain" type="warning" v-if="item.platform === 'ASSOCIATION_BOARD'"
                >协会官网外榜</el-tag
              >
              <el-tag effect="plain" v-if="item.platform === 'VP_SYSTEM'">VP System</el-tag>
              <el-button
                v-if="userStore.isAdmin"
                type="primary"
                link
                :icon="Edit"
                @click.stop="handleEdit(item)"
                >编辑</el-button
              >
            </div>

            <h3 class="title">{{ item.title }}</h3>
            <div class="training-term">
              <el-tag size="small" type="info" effect="plain">{{
                item.termName ? `计分学期：${item.termName}` : '未归属计分学期'
              }}</el-tag>
              <el-tag
                class="training-status"
                :type="passedTrainingIds.has(item._id) ? 'success' : 'danger'"
              >
                {{ passedTrainingIds.has(item._id) ? '已达标' : '未达标' }}
              </el-tag>
            </div>

            <div class="meta">
              <span>共 {{ item.problemCount }} 题</span>
              <span class="target">
                一队: {{ item.targetCountFirst ?? item.targetCount }} / 二队:
                {{ item.targetCountSecond ?? item.targetCount }}
              </span>
            </div>

            <div class="sync-deadline">
              <div>
                <span class="sync-deadline-label">数据同步截止时间（北京时间）</span>
                <div v-if="isTrainingSyncPlatform(item.platform)">
                  {{ item.autoSyncDeadline || '未设置' }}
                </div>
                <div v-else>仅手动导入</div>
              </div>
              <el-button
                v-if="userStore.isAdmin && isTrainingSyncPlatform(item.platform)"
                type="primary"
                link
                :aria-label="`设置${item.title}的自动同步截止时间`"
                @click.stop="openSyncSettings(item)"
              >
                设置
              </el-button>
            </div>

            <div class="progress-box">
              <div class="progress-info">
                <span>{{ getStatusText(item) }}</span>
                <span>{{ getProgress(item) }}%</span>
              </div>
              <el-progress
                :percentage="getProgress(item)"
                :status="getProgress(item) >= 100 ? 'success' : ''"
                :show-text="false"
                :stroke-width="8"
              />
              <div class="time-tip">
                持续时间 {{ formatTime(item.startTime) }} ——
                {{
                  formatTime(
                    new Date(
                      new Date(item.startTime).getTime() + item.duration * 1000,
                    ).toISOString(),
                  )
                }}
              </div>
            </div>
          </el-card>
        </el-col>
      </el-row>
    </el-card>

    <el-dialog
      v-if="userStore.isAdmin"
      v-model="syncSettingsVisible"
      title="训练自动同步设置"
      width="min(460px, 90vw)"
      :close-on-click-modal="!savingSyncSettings"
    >
      <p class="sync-settings-title">{{ syncTrainingTitle }}</p>
      <el-form label-position="top" @submit.prevent="saveSyncSettings">
        <el-form-item label="自动同步截止时间（北京时间）">
          <el-date-picker
            v-model="syncDeadline"
            type="datetime"
            value-format="YYYY-MM-DD HH:mm:ss"
            placeholder="请选择日期和时间"
            :disabled="savingSyncSettings"
          />
        </el-form-item>
        <p class="filter-tip">
          每天刷题数据同步结束后，系统会在截止前自动更新本场成绩。到达截止时间后由管理员手动同步，清空并保存可关闭本场自动同步。
        </p>
      </el-form>
      <template #footer>
        <el-button :disabled="savingSyncSettings" @click="syncSettingsVisible = false">取消</el-button>
        <el-button type="primary" :loading="savingSyncSettings" @click="saveSyncSettings">
          保存
        </el-button>
      </template>
    </el-dialog>

    <TrainingEditor ref="editorRef" @success="loadData" />
  </div>
</template>

<script setup lang="ts">
import { computed, ref, onMounted, onUnmounted } from 'vue'
import {
  getTrainingListApi,
  isTrainingSyncPlatform,
  updateTrainingSyncSettingsApi,
  type Training,
} from '@/api/training'
import { formatTime } from '@/utils/helps'
import TrainingEditor from './TrainingEditor.vue'
import { useUserStore } from '@/stores/user'
import { Edit } from '@element-plus/icons-vue'
import { ElMessage } from 'element-plus'
import { getTermsApi, type TrainingTerm } from '@/api/terms'

const userStore = useUserStore()
const list = ref<Training[]>([])
const syncSettingsVisible = ref(false)
const syncDeadline = ref<string | null>(null)
const syncTrainingId = ref('')
const syncTrainingTitle = ref('')
const savingSyncSettings = ref(false)

const openSyncSettings = (training: Training) => {
  if (savingSyncSettings.value) return
  syncTrainingId.value = training._id
  syncTrainingTitle.value = training.title
  syncDeadline.value = training.autoSyncDeadline ?? null
  syncSettingsVisible.value = true
}

const saveSyncSettings = async () => {
  const id = syncTrainingId.value
  if (!id || savingSyncSettings.value) return
  savingSyncSettings.value = true
  try {
    const { deadline } = await updateTrainingSyncSettingsApi(id, syncDeadline.value || null)
    const training = list.value.find((item) => item._id === id)
    if (training) training.autoSyncDeadline = deadline
    ElMessage.success('自动同步设置已保存')
    syncSettingsVisible.value = false
  } catch {
    // The API client displays the error. Keep the draft for retry.
  } finally {
    savingSyncSettings.value = false
  }
}

const editorRef = ref()
const passedTrainingIds = computed(() => {
  const userId = userStore.userInfo?._id
  return new Set(
    list.value
      .filter((training) =>
        userId && training.ranklist?.some((row) => row.userId === userId && row.isPassed === true),
      )
      .map((training) => training._id),
  )
})
const trainingType = ref<Training['type'] | ''>('')
const termId = ref('')
const terms = ref<TrainingTerm[]>([])
const loadingTerms = ref(false)
const termsError = ref('')
const loadTerms = async () => {
  loadingTerms.value = true
  termsError.value = ''
  try {
    terms.value = (await getTermsApi()).terms
    termId.value = terms.value[0]?._id || ''
  } catch {
    termsError.value = '学期选项暂时无法加载，其他筛选仍可使用。'
  } finally {
    loadingTerms.value = false
  }
  await loadData()
}
const startDate = ref<Date | null>(null)
const endDate = ref<Date | null>(null)
const loading = ref(false)
let requestId = 0

const loadData = async () => {
  if (loadingTerms.value) return
  if (startDate.value && endDate.value && startDate.value > endDate.value) {
    ElMessage.warning('起始时间不能晚于截止时间')
    return
  }
  const currentRequest = ++requestId
  loading.value = true
  try {
    const res = await getTrainingListApi({
      startDate: startDate.value?.toISOString(),
      endDate: endDate.value?.toISOString(),
      type: trainingType.value || undefined,
      termId: termId.value || undefined,
    })
    if (currentRequest === requestId) list.value = res
  } finally {
    if (currentRequest === requestId) loading.value = false
  }
}

const resetFilter = () => {
  trainingType.value = ''
  termId.value = terms.value[0]?._id || ''
  startDate.value = null
  endDate.value = null
  loadData()
}

const getProgress = (item: Training) => {
  const start = new Date(item.startTime).getTime()
  const end = start + item.duration * 1000
  const now = Date.now()
  if (now < start) return 0
  if (now > end) return 100
  return Math.ceil(((now - start) / (end - start)) * 100)
}

const getStatusText = (item: Training) => {
  const p = getProgress(item)
  if (p === 0) return '未开始'
  if (p >= 100) return '已结束'
  return '进行中 🔥'
}

const handleCreate = () => {
  editorRef.value.open() // 不传参就是新建
}

// 🟢 编辑
const handleEdit = (item: Training) => {
  editorRef.value.open(item) // 传参就是编辑
}

onMounted(() => {
  void loadTerms()
})
onUnmounted(() => {
  ++requestId
})
</script>

<style scoped>
.training-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
}
.mb-4 {
  margin-bottom: 16px;
}
.training-filter {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr)) repeat(2, minmax(220px, 1.25fr));
  gap: 12px 18px;
  padding: 18px;
  margin-bottom: 10px;
  border: 1px solid #e8edf4;
  border-radius: 12px;
  background: #f8fafc;
}
.training-filter :deep(.el-form-item) {
  min-width: 0;
  margin: 0;
}
.training-filter :deep(.el-date-editor),
.training-filter :deep(.el-select) {
  width: 100%;
}
.filter-actions {
  align-self: end;
  grid-column: 1 / -1;
}
.filter-actions :deep(.el-form-item__content) {
  justify-content: flex-end;
}
.training-term {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 12px;
}
.training-status {
  font-weight: 600;
}
.training-status.el-tag--success {
  --el-tag-text-color: #166534;
}
.training-status.el-tag--danger {
  --el-tag-text-color: #b91c1c;
}
.sync-deadline {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
  padding: 8px 10px;
  background: #f8fafc;
  border-radius: 6px;
  font-size: 13px;
}
.sync-deadline-label {
  color: #586474;
  font-size: 12px;
}
.sync-settings-title {
  margin: 0 0 16px;
  color: #303133;
  font-weight: 600;
}
@media (max-width: 1100px) {
  .training-filter {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
@media (max-width: 640px) {
  .training-filter {
    grid-template-columns: minmax(0, 1fr);
  }
}
.filter-tip {
  color: #909399;
  font-size: 12px;
  margin-bottom: 12px;
}
.card-header {
  gap: 8px;
  flex-wrap: wrap;
}
.training-card {
  cursor: pointer;
  transition: transform 0.2s;
  position: relative;
}
.training-card:hover {
  transform: translateY(-4px);
}
.card-header {
  display: flex;
  justify-content: space-between;
  margin-bottom: 10px;
}
.title {
  font-size: 16px;
  font-weight: bold;
  margin: 10px 0;
  height: 44px;
  overflow: hidden;
}
.meta {
  display: flex;
  justify-content: space-between;
  font-size: 13px;
  color: #666;
  margin-bottom: 15px;
}
.target {
  color: #f56c6c;
  font-weight: bold;
}
.progress-info {
  display: flex;
  justify-content: space-between;
  font-size: 12px;
  margin-bottom: 4px;
  color: #909399;
}
.time-tip {
  font-size: 12px;
  color: #c0c4cc;
  margin-top: 6px;
  text-align: right;
}
</style>
