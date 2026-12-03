<template>
  <div class="score-detail">
    <div class="score-cards">
      <div
        v-for="card in cards"
        :key="card.label"
        class="score-card"
        :class="{ 'below-minimum': card.highlight }"
      >
        <div>{{ card.label }}</div>
        <strong>{{ displayPoints(card.value) }}</strong>
        <span> / {{ card.max }} 分</span>
      </div>
    </div>

    <el-alert
      :type="
        belowMinimum
          ? 'error'
          : detail.provisional
            ? 'info'
            : belowThreshold
              ? 'warning'
              : 'success'
      "
      :title="summary"
      :closable="false"
      show-icon
    />

    <el-card shadow="never">
      <template #header><strong>常规训练赛</strong></template>
      <p class="explanation">
        单场分 = 有效通过题数 ÷ 达标题数 × 100，最高 100 分。当前计入
        {{ detail.training.counted }} 场，场均分按 {{ weights.training }} 分折合。
        <span v-if="detail.training.pending">{{ detail.training.pending }} 场暂无可计分记录。</span>
        <span v-if="detail.training.average !== null">
          场均 {{ displayPoints(detail.training.average) }} 分。
        </span>
      </p>
      <p v-if="detail.training.items.length" class="muted table-hint">
        横向滑动可查看本场计分明细。
      </p>
      <el-table :data="detail.training.items" row-key="id" empty-text="该学期暂无常规训练赛">
        <el-table-column label="训练" min-width="190">
          <template #default="{ row }">
            <RouterLink class="event-link" :to="`/admin/training/${row.id}`">{{
              row.title
            }}</RouterLink>
            <div class="muted">{{ time(row.startTime) }}</div>
          </template>
        </el-table-column>
        <el-table-column label="单场得分" width="96" align="right">
          <template #default="{ row }">{{ displayPoints(row.points) }}</template>
        </el-table-column>
        <el-table-column label="梯队 / 目标" width="112">
          <template #default="{ row }">{{ displayTeam(row.team) }} / {{ row.target }} 题</template>
        </el-table-column>
        <el-table-column label="过题数" width="88" align="right">
          <template #default="{ row }">{{ row.solved ?? '—' }}</template>
        </el-table-column>
        <el-table-column label="计分说明" min-width="215">
          <template #default="{ row }">
            <el-tag
              size="small"
              :type="
                row.status === 'scored' ? 'success' : row.status === 'absent' ? 'danger' : 'info'
              "
            >
              {{ statuses[row.status] }}
            </el-tag>
            <div class="muted">{{ row.reason }}</div>
            <div v-if="row.review?.note" class="muted">{{ row.review.note }}</div>
          </template>
        </el-table-column>
        <el-table-column v-if="manage" label="核验" width="85" align="center">
          <template #default="{ row }">
            <el-button
              link
              type="primary"
              :disabled="row.isProblemSetter || !ended(row)"
              @click="editTraining(row)"
            >
              核验
            </el-button>
          </template>
        </el-table-column>
      </el-table>
    </el-card>

    <el-card shadow="never">
      <template #header>
        <div class="section-title">
          <strong>学期有效刷题</strong>
          <el-button v-if="manage" link type="primary" @click="editPractice">核验</el-button>
        </div>
      </template>
      <p class="explanation">
        按协会官网 CP Tracker 记录统计指定平台在本学期首次有效通过的题数，满
        {{ practiceTarget }} 题得 {{ weights.practice }} 分。
      </p>
      <el-alert
        v-if="practiceSourceLabel(detail.practice.sourceStatus)"
        :title="practiceSourceLabel(detail.practice.sourceStatus)"
        type="info"
        :closable="false"
        class="practice-source-alert"
      />
      <el-descriptions :column="2" border>
        <el-descriptions-item
          v-for="entry in detail.practice.byPlatform"
          :key="entry.platform"
          :label="platformLabels[entry.platform] || entry.platform"
        >
          {{ displayPracticeCount(entry.count) }}
        </el-descriptions-item>
        <el-descriptions-item label="官网统计">{{
          displayPracticeCount(detail.practice.syncedCount)
        }}</el-descriptions-item>
        <el-descriptions-item label="最终计入">{{
          displayPracticeCount(detail.practice.effectiveCount)
        }}</el-descriptions-item>
        <el-descriptions-item label="折合得分">{{
          detail.practice.points === null ? '—' : `${displayPoints(detail.practice.points)} 分`
        }}</el-descriptions-item>
      </el-descriptions>
      <p v-if="detail.practice.review" class="muted review-note">
        {{
          detail.practice.review.status === 'invalidated'
            ? '本学期刷题分已清零'
            : '按核验后的有效题量计分'
        }}
        <span v-if="detail.practice.review.note"> · {{ detail.practice.review.note }}</span>
      </p>
    </el-card>

    <el-card shadow="never">
      <template #header>
        <div class="section-title">
          <strong>学期考核赛</strong>
          <el-button
            v-if="manage && detail.assessment.event"
            link
            type="primary"
            :disabled="!ended(detail.assessment.event)"
            @click="editAssessment"
            >核验</el-button
          >
        </div>
      </template>
      <p class="explanation">
        按同步的个人通过题数和累计罚时确定排名。原始分 = ⌊20 + 80 ×（有效人数 − 名次 + 1）÷
        有效人数⌋， 再折合为 {{ weights.assessment }} 分。
      </p>
      <el-descriptions v-if="detail.assessment.event" :column="2" border>
        <el-descriptions-item label="正赛">
          <RouterLink class="event-link" :to="`/admin/training/${detail.assessment.event.id}`">
            {{ detail.assessment.event.title }}
          </RouterLink>
        </el-descriptions-item>
        <el-descriptions-item label="比赛时间">{{
          time(detail.assessment.event.startTime)
        }}</el-descriptions-item>
        <el-descriptions-item label="有效人数">{{
          detail.assessment.participants || '—'
        }}</el-descriptions-item>
        <el-descriptions-item label="考核名次">{{
          detail.assessment.rank ?? '—'
        }}</el-descriptions-item>
        <el-descriptions-item label="通过题数">{{
          detail.assessment.solved ?? '—'
        }}</el-descriptions-item>
        <el-descriptions-item label="累计罚时（秒）">{{
          detail.assessment.penalty ?? '—'
        }}</el-descriptions-item>
        <el-descriptions-item label="原始分">{{
          detail.assessment.rawPoints ?? '—'
        }}</el-descriptions-item>
        <el-descriptions-item label="折合得分">{{
          displayPoints(detail.assessment.points)
        }}</el-descriptions-item>
      </el-descriptions>
      <p class="muted review-note">
        {{ detail.assessment.reason }}
        <span v-if="detail.assessment.review?.note"> · {{ detail.assessment.review.note }}</span>
        <span v-if="detail.assessment.awaitingSync">
          · 正赛还有 {{ detail.assessment.awaitingSync }} 条暂无可用于排名的数据</span
        >
      </p>
    </el-card>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import {
  displayPoints,
  displayPracticeCount,
  displayTeam,
  practiceSourceLabel,
  type ReviewInput,
  type ScoreDetailData,
  type TrainingScore,
} from '@/api/scores'

const props = defineProps<{
  detail: ScoreDetailData
  weights: { training: number; practice: number; assessment: number }
  practiceTarget: number
  manage?: boolean
}>()
const emit = defineEmits<{ review: [input: ReviewInput] }>()
const statuses: Record<string, string> = {
  scored: '计入',
  absent: '无故缺席',
  excused: '已批准请假',
  exempt: '免赛',
  pending: '暂不计分',
  upcoming: '未开始',
}
const platformLabels: Record<string, string> = {
  CWNUOJ: '学校 OJ',
  Luogu: '洛谷',
  NowCoder: '牛客',
}
const formatter = new Intl.DateTimeFormat('zh-CN', {
  timeZone: 'Asia/Shanghai',
  dateStyle: 'medium',
  timeStyle: 'short',
})
const time = (value: string) => formatter.format(new Date(value))
const ended = (event: { startTime: string; duration: number }) =>
  Date.parse(event.startTime) + event.duration * 1000 <= Date.now()
const belowThreshold = computed(() => {
  const { total, totalMax } = props.detail
  return totalMax > 0 && total / totalMax < 0.6
})
const belowMinimum = computed(() => !props.manage && belowThreshold.value)
const cards = computed(() => [
  {
    label: props.detail.provisional ? '当前累计分' : '学期总分',
    value: props.detail.total,
    max: props.detail.totalMax,
    highlight: belowMinimum.value,
  },
  { label: '常规训练赛', value: props.detail.training.points, max: props.weights.training },
  { label: '学期有效刷题', value: props.detail.practice.points, max: props.weights.practice },
  { label: '学期考核赛', value: props.detail.assessment.points, max: props.weights.assessment },
])
const summary = computed(() => {
  if (belowMinimum.value) return '当前得分率低于 60%。'
  if (props.detail.provisional) {
    return '按已同步记录实时计算。未开始或暂无可用数据的项目暂不计入当前累计分。'
  }
  return belowThreshold.value ? '当前得分率低于 60%。' : '当前得分率达到 60% 标准。'
})
const editTraining = (row: TrainingScore) =>
  emit('review', {
    kind: 'training',
    itemId: row.id,
    title: row.title,
    maxSolved: row.problemCount,
    review: row.review,
    solved: row.solved,
  })
const editPractice = () =>
  emit('review', {
    kind: 'practice',
    itemId: 'practice',
    title: '学期有效刷题',
    review: props.detail.practice.review,
    solved: props.detail.practice.effectiveCount,
  })
const editAssessment = () => {
  const { event, review, solved, penalty } = props.detail.assessment
  if (event)
    emit('review', {
      kind: 'assessment',
      itemId: event.id,
      title: event.title,
      maxSolved: event.problemCount,
      review,
      solved,
      penalty,
    })
}
</script>

<style scoped>
.score-detail {
  display: grid;
  gap: 16px;
}
.score-cards {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
  gap: 12px;
}
.score-card {
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 8px;
  padding: 14px;
  background: var(--el-bg-color);
}
.score-card.below-minimum {
  border-color: var(--el-color-danger-light-7);
  background: var(--el-color-danger-light-9);
}
.score-card.below-minimum strong {
  color: var(--el-color-danger);
}
.score-card strong {
  font-size: 26px;
  font-variant-numeric: tabular-nums;
}
.score-card span,
.muted,
.explanation {
  color: var(--el-text-color-secondary);
  font-size: 13px;
}
.explanation {
  margin: 0 0 12px;
}
.table-hint {
  display: none;
  margin: 0 0 6px;
}
@media (max-width: 768px) {
  .table-hint {
    display: block;
  }
}
.review-note {
  margin: 12px 0 0;
}
.practice-source-alert {
  margin-bottom: 12px;
}
.event-link {
  color: var(--el-color-primary);
}
.section-title {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
</style>
