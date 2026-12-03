<template>
  <div class="scores-view">
    <el-card shadow="never">
      <div class="page-header">
        <div>
          <h2>{{ manage ? '成绩管理' : '我的成绩' }}</h2>
          <p>
            {{
              manage
                ? '按学期查看在役队员成绩，按当前累计分从高到低排列。'
                : '查看本人的学期总分及各项计分依据。'
            }}
          </p>
        </div>
        <div class="term-filter">
          <label for="score-term">计分学期</label>
          <el-select
            id="score-term"
            v-model="termId"
            :disabled="!terms.length"
            placeholder="选择学期"
            @change="load"
          >
            <el-option
              v-for="term in terms"
              :key="term._id"
              :label="term.termName"
              :value="term._id"
            />
          </el-select>
          <el-button :loading="loading" @click="load(termId)">刷新</el-button>
        </div>
      </div>
      <div v-if="currentTerm && currentTerm._id === termId" class="term-caption">
        刷题统计自 {{ currentTerm.startTime }} 起
        <span v-if="currentTerm.nextStartTime"
          >，截至 {{ currentTerm.nextStartTime }} 00:00 前</span
        >
        <span v-else>，随系统同步更新</span>（北京时间）。
      </div>
    </el-card>

    <el-alert
      v-if="loadError"
      type="error"
      title="成绩暂时无法加载，请刷新重试。"
      :closable="false"
    />
    <div v-else v-loading="loading" class="score-results">
      <el-empty
        v-if="!loading && !currentTerm"
        description="暂无学期，请在系统设置中添加或同步学期"
      />
      <template v-else-if="currentTerm && currentTerm._id === termId">
        <template v-if="manage">
          <el-card shadow="never">
            <div v-if="management?.assessments.length" class="main-assessment">
              <label for="main-assessment">统一考核赛</label>
              <el-select
                id="main-assessment"
                :model-value="management.mainAssessmentId || ''"
                :disabled="loading || savingAssessment"
                placeholder="请选择该学期的正赛"
                @change="chooseAssessment"
              >
                <el-option
                  v-for="event in management.assessments"
                  :key="event.id"
                  :value="event.id"
                  :label="event.title"
                />
              </el-select>
              <span
                >默认取本学期最早的考核赛，可在此切换正赛。批准缓考的成绩可在队员详情中登记。</span
              >
            </div>
            <el-alert
              v-else
              type="info"
              title="该学期暂无统一考核赛，当前只计入已有数据的分项。"
              :closable="false"
            />
            <el-table :data="management?.rows || []" row-key="member.id" empty-text="暂无在役队员">
              <el-table-column label="排名" width="72" align="center">
                <template #default="{ row }">{{ row.rank ?? '—' }}</template>
              </el-table-column>
              <el-table-column label="队员" min-width="140">
                <template #default="{ row }">
                  <strong>{{ row.member.realName }}</strong>
                  <div class="term-caption">{{ row.member.studentId }}</div>
                </template>
              </el-table-column>
              <el-table-column label="梯队" width="78">
                <template #default="{ row }">{{ displayTeam(row.member.team) }}</template>
              </el-table-column>
              <el-table-column
                :label="`训练赛 / ${weights.training}`"
                min-width="106"
                align="right"
              >
                <template #default="{ row }">{{ displayPoints(row.trainingPoints) }}</template>
              </el-table-column>
              <el-table-column :label="`刷题 / ${weights.practice}`" min-width="106" align="right">
                <template #default="{ row }">
                  {{ displayPoints(row.practicePoints) }}
                  <div v-if="row.practiceCount !== null" class="term-caption">
                    {{ displayPracticeCount(row.practiceCount) }}
                  </div>
                  <div v-if="practiceSourceLabel(row.practiceSourceStatus)" class="term-caption">
                    {{ practiceSourceLabel(row.practiceSourceStatus) }}
                  </div>
                </template>
              </el-table-column>
              <el-table-column
                :label="`考核赛 / ${weights.assessment}`"
                min-width="106"
                align="right"
              >
                <template #default="{ row }">{{ displayPoints(row.assessmentPoints) }}</template>
              </el-table-column>
              <el-table-column label="当前累计分" min-width="115" align="right">
                <template #default="{ row }">
                  <strong>{{ displayPoints(row.total) }}</strong>
                  <span class="term-caption"> / {{ row.totalMax }}</span>
                </template>
              </el-table-column>
              <el-table-column label="操作" width="90" align="center">
                <template #default="{ row }">
                  <el-button link type="primary" @click="openDetail(row.member.id)"
                    >成绩详情</el-button
                  >
                </template>
              </el-table-column>
            </el-table>
            <p class="term-caption">
              共
              {{ management?.rows.length || 0 }}
              名在役队员。未开始的项目暂不计分，排名随同步数据更新。
            </p>
          </el-card>
        </template>
        <ScoreDetail
          v-else-if="personal"
          :detail="personal"
          :weights="weights"
          :practice-target="practiceTarget"
        />
      </template>
    </div>

    <el-drawer
      v-if="manage"
      v-model="drawerVisible"
      size="min(940px, 100vw)"
      title="队员成绩详情"
      destroy-on-close
      @closed="clearDrawer"
    >
      <div v-loading="detailLoading" class="drawer-body">
        <el-alert v-if="detailError" type="error" title="队员成绩暂时无法加载。" :closable="false">
          <el-button link type="primary" @click="reloadDetail()">重试</el-button>
        </el-alert>
        <template v-else-if="selectedDetail">
          <h3>{{ selectedDetail.member.realName }} · {{ currentTerm?.termName }}</h3>
          <ScoreDetail
            :detail="selectedDetail"
            :weights="weights"
            :practice-target="practiceTarget"
            manage
            @review="openReview"
          />
        </template>
      </div>
    </el-drawer>

    <el-dialog
      v-if="manage"
      v-model="reviewVisible"
      title="核验成绩"
      width="min(460px, 94vw)"
      append-to-body
      :close-on-click-modal="false"
    >
      <el-form v-if="reviewInput" label-position="top" @submit.prevent="submitReview">
        <el-form-item label="计分项目">{{ reviewInput.title }}</el-form-item>
        <el-form-item label="核验状态">
          <el-select v-model="reviewStatus" class="full-width">
            <el-option
              v-for="choice in reviewChoices"
              :key="choice.value"
              :label="choice.label"
              :value="choice.value"
            />
          </el-select>
        </el-form-item>
        <el-form-item
          v-if="needsCount"
          :label="reviewInput.kind === 'practice' ? '核验后有效题数' : '个人赛中通过题数'"
        >
          <el-input-number
            v-model="reviewSolved"
            :min="0"
            :precision="0"
            :max="reviewStatus === 'makeup' ? undefined : reviewInput.maxSolved"
          />
        </el-form-item>
        <el-form-item v-if="needsCount && reviewInput.kind === 'assessment'" label="累计罚时（秒）">
          <el-input-number v-model="reviewPenalty" :min="0" />
        </el-form-item>
        <el-form-item v-if="reviewStatus !== 'auto'" label="备注（队员可见）">
          <el-input v-model="reviewNote" type="textarea" maxlength="200" show-word-limit />
        </el-form-item>
        <p v-if="reviewStatus === 'makeup'" class="term-caption">
          请填写可与正赛比较的补测成绩。系统按正赛榜单定位名次。
        </p>
      </el-form>
      <template #footer>
        <el-button :disabled="savingReview" @click="reviewVisible = false">取消</el-button>
        <el-button type="primary" :loading="savingReview" @click="submitReview">保存核验</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { ElMessage } from 'element-plus'
import type { TrainingTerm } from '@/api/terms'
import {
  displayPoints,
  displayPracticeCount,
  displayTeam,
  getManagedScore,
  getManagedScores,
  getMyScores,
  practiceSourceLabel,
  saveScoreReview,
  setScoreAssessment,
  type ReviewInput,
  type ReviewStatus,
  type ScoreDetailData,
  type ScoreManagementData,
} from '@/api/scores'
import ScoreDetail from './ScoreDetail.vue'

const props = defineProps<{ manage?: boolean }>()
const termId = ref('')
const terms = ref<TrainingTerm[]>([])
const currentTerm = ref<TrainingTerm | null>(null)
const weights = ref({ training: 24, practice: 16, assessment: 60 })
const practiceTarget = ref(150)
const management = ref<ScoreManagementData | null>(null)
const personal = ref<ScoreDetailData | null>(null)
const loading = ref(false)
const loadError = ref(false)
let requestSequence = 0

async function load(selected?: string, background = false) {
  const sequence = ++requestSequence
  if (!background) {
    loading.value = true
    loadError.value = false
  }
  try {
    const response = props.manage ? await getManagedScores(selected) : await getMyScores(selected)
    if (sequence !== requestSequence) return
    terms.value = response.terms
    currentTerm.value = response.term
    termId.value = response.term?._id || ''
    weights.value = response.weights
    practiceTarget.value = response.practiceTarget
    if ('rows' in response) management.value = response
    else personal.value = response.detail
  } catch {
    if (!background && sequence === requestSequence) loadError.value = true
  } finally {
    if (sequence === requestSequence) loading.value = false
  }
}

const savingAssessment = ref(false)
async function chooseAssessment(eventId: string) {
  if (!currentTerm.value || savingAssessment.value) return
  const selected = currentTerm.value._id
  savingAssessment.value = true
  try {
    await setScoreAssessment(selected, eventId)
    if (termId.value === selected) await load(selected)
    ElMessage.success('已设置统一考核赛')
  } catch {
    // Request errors are shown by the shared client.
  } finally {
    savingAssessment.value = false
  }
}

const drawerVisible = ref(false)
const selectedMemberId = ref('')
const detailTermId = ref('')
const selectedDetail = ref<ScoreDetailData | null>(null)
const detailLoading = ref(false)
const detailError = ref(false)
let detailSequence = 0

function openDetail(userId: string) {
  if (!currentTerm.value) return
  selectedMemberId.value = userId
  detailTermId.value = currentTerm.value._id
  selectedDetail.value = null
  drawerVisible.value = true
  void reloadDetail()
}
async function reloadDetail(background = false) {
  const sequence = ++detailSequence
  if (!background) {
    detailLoading.value = true
    detailError.value = false
  }
  try {
    const result = await getManagedScore(selectedMemberId.value, detailTermId.value)
    if (sequence === detailSequence) selectedDetail.value = result
  } catch {
    if (!background && sequence === detailSequence) detailError.value = true
  } finally {
    if (sequence === detailSequence) detailLoading.value = false
  }
}
function clearDrawer() {
  detailSequence++
  selectedDetail.value = null
}

const reviewVisible = ref(false)
const reviewInput = ref<ReviewInput | null>(null)
const reviewStatus = ref<ReviewStatus | 'auto'>('auto')
const reviewSolved = ref<number>()
const reviewPenalty = ref<number>()
const reviewNote = ref('')
const savingReview = ref(false)
const needsCount = computed(
  () => reviewStatus.value === 'scored' || reviewStatus.value === 'makeup',
)
const reviewChoices = computed(() => {
  const auto = { value: 'auto', label: '使用系统记录' }
  if (reviewInput.value?.kind === 'practice') {
    return [
      auto,
      { value: 'scored', label: '按核验后有效题量计分' },
      { value: 'invalidated', label: '违规清零' },
    ]
  }
  const common = [
    auto,
    { value: 'scored', label: '核验为有效成绩' },
    { value: 'absent', label: '确认无故缺席（0 分）' },
    { value: 'exempt', label: '不纳入本场考核' },
  ]
  return reviewInput.value?.kind === 'assessment'
    ? [
        ...common,
        { value: 'excused', label: '已批准缓考' },
        { value: 'makeup', label: '登记补测成绩' },
      ]
    : [...common, { value: 'excused', label: '已批准请假' }]
})

let timer: ReturnType<typeof setInterval>
let refreshing = false
onMounted(() => {
  void load()
  timer = setInterval(async () => {
    if (
      document.visibilityState !== 'visible' ||
      !termId.value ||
      loading.value ||
      loadError.value ||
      detailLoading.value ||
      reviewVisible.value ||
      savingReview.value ||
      savingAssessment.value ||
      refreshing
    )
      return
    refreshing = true
    try {
      await Promise.all([
        load(termId.value, true),
        drawerVisible.value && selectedDetail.value ? reloadDetail(true) : undefined,
      ])
    } finally {
      refreshing = false
    }
  }, 30000)
})
onUnmounted(() => {
  clearInterval(timer)
  requestSequence++
  detailSequence++
})

function openReview(input: ReviewInput) {
  reviewInput.value = input
  reviewStatus.value = input.review?.status || 'auto'
  reviewSolved.value = input.review?.solved ?? input.solved ?? undefined
  reviewPenalty.value = input.review?.penalty ?? input.penalty ?? undefined
  reviewNote.value = input.review?.note || ''
  reviewVisible.value = true
}

async function submitReview() {
  const input = reviewInput.value
  if (!input || savingReview.value) return
  if (needsCount.value && reviewSolved.value == null) return ElMessage.warning('请填写题数')
  if (needsCount.value && input.kind === 'assessment' && reviewPenalty.value == null) {
    return ElMessage.warning('请填写累计罚时')
  }
  savingReview.value = true
  try {
    await saveScoreReview(
      detailTermId.value,
      selectedMemberId.value,
      input.itemId,
      reviewStatus.value === 'auto'
        ? null
        : {
            status: reviewStatus.value,
            solved: reviewSolved.value,
            penalty: reviewPenalty.value,
            note: reviewNote.value,
          },
    )
    reviewVisible.value = false
    ElMessage.success('成绩核验已保存')
    await Promise.all([reloadDetail(), load(termId.value)])
  } catch {
    // Request errors are shown by the shared client.
  } finally {
    savingReview.value = false
  }
}
</script>

<style scoped>
.scores-view {
  display: grid;
  gap: 16px;
}
.page-header,
.term-filter,
.main-assessment {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
}
.page-header {
  justify-content: space-between;
}
.page-header h2 {
  margin: 0;
  font-size: 22px;
}
.page-header p,
.term-caption,
.main-assessment span {
  color: var(--el-text-color-secondary);
  font-size: 13px;
}
.page-header p {
  margin: 4px 0 0;
}
.term-caption {
  margin-top: 8px;
}
.term-filter .el-select {
  width: 148px;
}
.main-assessment {
  margin-bottom: 12px;
}
.main-assessment .el-select {
  width: min(320px, 100%);
}
.score-results,
.drawer-body {
  min-height: 110px;
}
.drawer-body h3 {
  margin: 0 0 16px;
}
.full-width {
  width: 100%;
}
</style>
