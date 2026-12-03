<template>
  <div class="training-detail" v-loading="loading">
    <div class="page-header">
      <div class="left">
        <el-button icon="Back" circle @click="$router.back()" class="mr-4" />
        <span class="title">{{ info.title }}</span>
      </div>
      <div class="right">
        <el-button
          v-if="info.resolvedPracticeUrl"
          tag="a"
          :href="info.resolvedPracticeUrl"
          target="_blank"
          rel="noopener noreferrer"
          type="primary"
          plain
          :icon="Link"
          >前往补题</el-button
        >
        <el-button v-if="userStore.isAdmin" :icon="Edit" @click="editorRef?.open(info)"
          >编辑训练</el-button
        >
        <el-button
          v-if="isRemotePlatform && userStore.isAdmin"
          type="primary"
          :loading="syncing"
          @click="handleRefresh"
        >
          <el-icon><Refresh /></el-icon> 同步 {{ platformName }}
        </el-button>

        <el-button
          v-if="info.platform === 'LOCAL' && userStore.isAdmin"
          type="success"
          @click="importDialogVisible = true"
        >
          <el-icon><Upload /></el-icon> 导入成绩
        </el-button>
        <el-button type="danger" plain v-show="userStore.isAdmin" @click="handleDelete">
          删除
        </el-button>
      </div>
    </div>

    <el-card shadow="never" class="target-card mt-4">
      <el-tag effect="plain">计分学期：{{ info.termName || '未归属学期' }}</el-tag>
      <el-tag
        v-if="info.eventTermName && info.eventTermId !== info.resolvedTermId"
        type="info"
        effect="plain"
        >举办学期：{{ info.eventTermName }}</el-tag
      >
      <span v-if="info.termAssignment === 'automatic'" class="target-tip"
        >历史记录按举办时间匹配，编辑时可指定计分学期。</span
      >
      <el-tag type="success" effect="plain"
        >一队达标：{{ info.targetCountFirst ?? info.targetCount }}</el-tag
      >
      <el-tag type="warning" effect="plain"
        >二队达标：{{ info.targetCountSecond ?? info.targetCount }}</el-tag
      >
      <span class="target-tip">每位队员会按当前所属队伍计算达标状态。</span>
      <span v-if="isRemotePlatform" class="target-tip">
        数据同步截止时间（北京时间）{{ info.autoSyncDeadline || '未设置' }}
      </span>
      <span v-if="info.lastSyncedAt" class="target-tip">
        最近同步（北京时间）{{ new Date(info.lastSyncedAt).toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai' }) }}
      </span>
    </el-card>

    <el-card v-if="info.problemSetters?.length" shadow="never" class="setter-card mt-4">
      <span class="setter-label">本场出题人</span>
      <el-tag v-for="member in info.problemSetters" :key="member._id" type="warning" effect="plain">
        {{ member.realName }}（{{ member.studentId || '未填学号' }}）
      </el-tag>
      <span class="target-tip">默认完成全部题目，刷新或导入成绩后仍保留。</span>
    </el-card>

    <el-alert v-if="info.platform === 'CWNUOJ'" class="mt-4" type="info" :closable="false">
      <template #title
        >按协会 OJ 绑定 ID 统计这些题目的通过情况，包含赛后补题；未绑定或 ID
        无效的队员会单独标记。</template
      >
      <a :href="info.cwnuojContestUrl" target="_blank" rel="noopener noreferrer">查看原比赛</a>
    </el-alert>

    <el-card shadow="never" class="mt-4" v-if="isRemotePlatform">
      <el-alert v-if="info.platform === 'VP_SYSTEM'" type="info" :closable="false" class="mb-4">
        <template #title
          >通过已认证的协会官网 ID 匹配，各队员采用最近一次已结束
          VP；团队通过题目分别计入每位成员的个人训练统计。</template
        >
        <p>
          {{
            info.vpIncludePractice
              ? '达标题数包含赛后补题，赛中通过与赛后补题分开展示。'
              : '达标题数只统计赛中通过，赛后补题单独展示。'
          }}
          同一比赛多次 VP 时，刷新会采用最新的已结束记录。
        </p>
        <a :href="info.vpContestUrl" target="_blank" rel="noopener noreferrer">查看原站比赛</a>
      </el-alert>
      <el-alert
        v-if="info.platform === 'VP_SYSTEM' && info.vpFrozen"
        type="warning"
        :closable="false"
        class="mb-4"
        title="部分 VP 历史快照标记为封榜，仅展示云端已公开的结果，请在 VP System 更新历史后再同步。"
      />
      <el-alert
        v-if="info.platform === 'ASSOCIATION_BOARD'"
        type="info"
        :closable="false"
        class="mb-4"
      >
        <template #title
          >按已认证的协会官网账号及用户 ID 匹配。{{
            info.associationBoardScope === 'team'
              ? '当前为团队榜，团队通过题目分别计入每位成员的个人训练统计，并按各自队伍目标判断达标。'
              : '当前为个人成绩视图。'
          }}</template
        >
        <p>
          未绑定的队员请退出后使用协会官网账号重新登录一次，再同步成绩。学校 OJ 用户 ID 与官网 ID
          独立。
        </p>
        <p v-if="info.associationBoardType === 'GPLT' && info.associationBoardScope === 'team'">
          团队通过题目取所有成员通过题目的并集，每题只计一次；每位成员记入相同的团队通过题目，分数保留外榜的团队合计。
        </p>
        <a :href="info.associationBoardUrl" target="_blank" rel="noopener noreferrer"
          >查看官网外榜</a
        >
      </el-alert>
      <el-alert
        v-if="info.platform === 'ASSOCIATION_BOARD' && info.associationBoardFrozen"
        type="warning"
        :closable="false"
        class="mb-4"
        title="外榜尚未解封，只统计当前公开成绩；隐藏成绩公布后请重新同步。"
      />
      <el-table :data="sortedRanklist" stripe style="width: 100%">
        <el-table-column type="index" label="#" width="60" align="center" />

        <el-table-column label="姓名" width="120" fixed>
          <template #default="{ row }">
            <span class="font-bold">{{ row.realName }}</span>
            <el-tag v-if="row.isProblemSetter" size="small" type="warning" class="setter-badge"
              >出题人</el-tag
            >
          </template>
        </el-table-column>

        <el-table-column prop="solved" label="题数" width="80" align="center" sortable>
          <template #default="{ row }">
            <span :class="getScoreClass(row)">{{ row.solved }}</span>
          </template>
        </el-table-column>
        <el-table-column
          v-if="info.platform === 'VP_SYSTEM'"
          label="赛中 / 补题"
          width="120"
          align="center"
        >
          <template #default="{ row }">{{
            row.isProblemSetter
              ? '默认全题'
              : `${row.vpContestSolved ?? '—'} / ${row.vpPracticeSolved ?? '—'}`
          }}</template>
        </el-table-column>
        <el-table-column
          v-if="info.platform === 'VP_SYSTEM'"
          label="VP 原榜排名"
          width="110"
          align="center"
        >
          <template #default="{ row }">{{
            row.isProblemSetter ? '—' : row.vpRank || '—'
          }}</template>
        </el-table-column>
        <el-table-column
          v-if="info.platform === 'VP_SYSTEM'"
          label="参赛身份 / 历史"
          min-width="180"
        >
          <template #default="{ row }">
            <div v-if="row.isProblemSetter">出题人默认完成</div>
            <template v-else-if="row.syncStatus === 'synced'"
              ><div>{{ row.sourceName || '—' }}</div>
              <el-tag size="small" effect="plain">{{
                row.resultScope === 'team' ? '团队成绩计入个人' : '个人成绩'
              }}</el-tag>
              <div class="target-text">共 {{ row.vpHistoryCount }} 次，采用最近一次</div>
              <div v-if="row.vpStartedAt" class="target-text">
                {{ new Date(row.vpStartedAt).toLocaleString('zh-CN') }}
              </div></template
            >
            <span v-else>—</span>
          </template>
        </el-table-column>

        <el-table-column
          v-if="info.platform === 'CWNUOJ'"
          label="学校 OJ ID"
          width="120"
          align="center"
        >
          <template #default="{ row }">{{ row.cwnuojUid || '未绑定' }}</template>
        </el-table-column>

        <el-table-column
          v-if="info.platform !== 'CWNUOJ'"
          prop="penalty"
          label="罚时"
          width="100"
          align="center"
          sortable
        >
          <template #default="{ row }">
            <span class="text-gray-500 font-mono text-xs">
              {{ row.isProblemSetter ? '—' : formatDuration(row.penalty) }}
            </span>
          </template>
        </el-table-column>

        <el-table-column
          v-if="['ASSOCIATION_BOARD', 'VP_SYSTEM'].includes(info.platform)"
          label="协会官网账号 / 用户 ID"
          min-width="180"
        >
          <template #default="{ row }"
            ><div>{{ row.associationAccount || '未绑定' }}</div>
            <div class="target-text">ID：{{ row.associationUserId || '—' }}</div></template
          >
        </el-table-column>
        <el-table-column
          v-if="info.platform === 'ASSOCIATION_BOARD'"
          label="外榜成绩来源"
          min-width="150"
        >
          <template #default="{ row }"
            ><div>{{ row.isProblemSetter ? '出题人默认完成' : row.sourceName || '—' }}</div>
            <el-tag
              v-if="!row.isProblemSetter && row.syncStatus === 'synced'"
              size="small"
              effect="plain"
              >{{ row.resultScope === 'team' ? '团队成绩计入个人' : '个人成绩' }}</el-tag
            >
            <div v-if="row.sourceScore !== undefined" class="target-text">
              得分 {{ row.sourceScore }}
            </div></template
          >
        </el-table-column>

        <el-table-column label="状态" width="128" align="center">
          <template #default="{ row }">
            <el-tag v-if="row.isProblemSetter" type="warning">出题人 · 全题</el-tag>
            <el-tag v-else-if="row.syncStatus === 'unbound'" type="info">{{
              ['ASSOCIATION_BOARD', 'VP_SYSTEM'].includes(info.platform)
                ? '未绑定官网 ID'
                : '未绑定 OJ ID'
            }}</el-tag>
            <el-tag v-else-if="row.syncStatus === 'invalid-id'" type="danger">OJ ID 无效</el-tag>
            <el-tag v-else-if="row.syncStatus === 'not-participating'" type="info">{{
              info.platform === 'VP_SYSTEM' ? '无已结束 VP' : '外榜无记录'
            }}</el-tag>
            <el-tag v-else-if="row.syncStatus === 'vp-unbound'" type="info">VP 未关联账号</el-tag>
            <el-tag v-else-if="row.syncStatus === 'ambiguous'" type="danger">账号关联重复</el-tag>
            <el-tag v-else-if="row.isAK" type="warning" effect="dark">AK</el-tag>
            <el-tag v-else-if="row.isPassed" type="success">达标</el-tag>
            <el-tag
              v-else-if="info.platform === 'ASSOCIATION_BOARD' && info.associationBoardFrozen"
              type="warning"
              >待解封</el-tag
            >
            <el-tag v-else type="info">未达标</el-tag>
            <div class="target-text">目标 {{ getRowTarget(row) }}</div>
          </template>
        </el-table-column>

        <el-table-column
          v-for="index in info.problemCount"
          :key="index"
          :label="
            info.platform === 'VP_SYSTEM'
              ? info.vpProblems?.[index - 1] || getProblemLabel(index)
              : info.platform === 'ASSOCIATION_BOARD'
                ? info.associationBoardProblems?.[index - 1]?.id || getProblemLabel(index)
                : getProblemLabel(index)
          "
          align="center"
          min-width="50"
        >
          <template #default="{ row }">
            <div class="problem-cell" :class="getProblemCellClass(row, index - 1)">
              <a
                v-if="info.platform === 'CWNUOJ'"
                :href="`https://oj.cwnupaa.com/p/${info.cwnuojProblemIds?.[index - 1]}`"
                target="_blank"
                rel="noopener noreferrer"
                :aria-label="`查看题目 ${getProblemLabel(index)}`"
                >{{ isAC(row, index - 1) ? '✓' : '—' }}</a
              >
              <el-tooltip
                v-else-if="info.platform === 'VP_SYSTEM'"
                :content="vpProblemTip(row, index - 1)"
                ><span>{{
                  isAC(row, index - 1)
                    ? '✓'
                    : row.problemStatus?.[String(index - 1)]?.practiceAccepted
                      ? '↗'
                      : '—'
                }}</span></el-tooltip
              >
              <el-tooltip
                v-else-if="info.platform === 'ASSOCIATION_BOARD'"
                :content="boardProblemTip(row, index - 1)"
              >
                <span>{{
                  isAC(row, index - 1)
                    ? '✓'
                    : row.problemStatus?.[String(index - 1)]?.status === 'PENDING'
                      ? '?'
                      : '—'
                }}</span>
              </el-tooltip>
              <span v-else-if="isAC(row, index - 1)">✓</span>
            </div>
          </template>
        </el-table-column>
      </el-table>
    </el-card>

    <el-card shadow="never" class="mt-4" v-else>
      <el-table :data="sortedRanklist" stripe style="width: 100%">
        <el-table-column label="姓名" prop="realName" width="150" align="center">
          <template #default="{ row }">
            <span class="font-bold text-lg">{{ row.realName }}</span>
            <el-tag v-if="row.isProblemSetter" size="small" type="warning" class="setter-badge"
              >出题人</el-tag
            >
          </template>
        </el-table-column>

        <el-table-column label="学号" prop="vjudgeHandle" width="150" align="center">
          <template #default="{ row }">
            <span class="text-gray-500">{{ row.vjudgeHandle || '-' }}</span>
          </template>
        </el-table-column>

        <el-table-column label="状态" align="center">
          <template #default="{ row }">
            <el-tag v-if="row.isProblemSetter" type="warning" size="large">默认全题完成</el-tag>
            <el-tag v-else-if="row.isAK" type="warning" effect="dark" size="large">AK 全场</el-tag>
            <el-tag v-else-if="row.isPassed" type="success" size="large">已达标</el-tag>
            <el-tag v-else type="info" size="large">未达标</el-tag>
            <div class="target-text">目标 {{ getRowTarget(row) }}</div>
          </template>
        </el-table-column>

        <el-table-column label="过题数" prop="solved" sortable align="center">
          <template #default="{ row }">
            <span class="text-xl font-bold" :class="getScoreClass(row)">{{ row.solved }}</span>
            <span class="text-gray-400 text-sm ml-1">/ {{ info.problemCount }}</span>
          </template>
        </el-table-column>

        <el-table-column label="Rank / Total" align="center">
          <template #default="{ $index }">
            <span class="font-mono">
              <span class="font-bold">{{ $index + 1 }}</span>
              <span class="text-gray-400 mx-1">/</span>
              <span>{{ sortedRanklist.length }}</span>
            </span>
          </template>
        </el-table-column>
      </el-table>
    </el-card>

    <el-dialog
      v-model="importDialogVisible"
      title="导入训练成绩"
      width="min(540px, 92vw)"
      destroy-on-close
      :show-close="!importing"
      :close-on-click-modal="!importing"
      :close-on-press-escape="!importing"
      @close="clearImport"
    >
      <div class="score-import">
        <p>下载 Excel 模板，保留前两行的表头和填写说明，从第 3 行开始每人填写一条成绩。</p>
        <el-button :icon="Download" :loading="downloadingTemplate" @click="downloadTemplate">
          下载成绩模板
        </el-button>
        <label for="score-workbook">上传填写好的模板（.xlsx，最大 5 MB）</label>
        <input id="score-workbook" type="file" accept=".xlsx" :disabled="importing" @change="selectWorkbook" />
        <p v-if="checkingFile" role="status">正在核对成绩和队员名单…</p>
        <el-alert v-if="uploadError" :title="uploadError" type="error" :closable="false" />
        <el-alert v-if="preview" type="warning" :closable="false" show-icon>
          <template #title>已匹配 {{ preview.matched }} 名队员，确认后将替换本场成绩。</template>
          <p>表外 {{ preview.omitted }} 名在役队员的原始过题数将记为 0。出题人仍按完成全部题目计分。</p>
        </el-alert>
      </div>
      <template #footer>
        <el-button @click="importDialogVisible = false" :disabled="importing">取消</el-button>
        <el-button type="primary" @click="handleImport" :disabled="!preview" :loading="importing">确认导入</el-button>
      </template>
    </el-dialog>
    <TrainingEditor ref="editorRef" @success="loadData" />
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  getTrainingDetailApi,
  refreshTrainingApi,
  deleteTrainingApi,
  type Training,
  type TrainingImportPreview,
  getTrainingImportTemplateApi,
  previewTrainingImportApi,
  importTrainingDataApi,
  isTrainingSyncPlatform,
} from '@/api/training'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Download, Refresh, Upload, Edit, Link } from '@element-plus/icons-vue'
import { downloadBlob } from '@/utils/download'
import { useUserStore } from '@/stores/user'
import TrainingEditor from './TrainingEditor.vue'

const userStore = useUserStore()
const route = useRoute()
const router = useRouter()
const id = route.params.id as string

const loading = ref(false)
const syncing = ref(false)
const editorRef = ref<InstanceType<typeof TrainingEditor>>()
const info = ref<Training>({
  _id: '',
  title: '',
  type: 'TRAINING',
  platform: 'LOCAL',
  problemCount: 0,
  targetCount: 0,
  targetCountFirst: 0,
  targetCountSecond: 0,
  startTime: '',
  duration: 0,
  ranklist: [],
})
const importDialogVisible = ref(false)
const workbookFile = ref<File | null>(null)
const preview = ref<TrainingImportPreview | null>(null)
const uploadError = ref('')
const downloadingTemplate = ref(false)
const checkingFile = ref(false)
const importing = ref(false)

const isRemotePlatform = computed(() => isTrainingSyncPlatform(info.value.platform))
const platformName = computed(() =>
  info.value.platform === 'VP_SYSTEM'
    ? 'VP System 历史'
    : info.value.platform === 'ASSOCIATION_BOARD'
      ? '协会官网外榜'
      : info.value.platform === 'CWNUOJ'
        ? '协会 OJ 补题情况'
        : info.value.platform === 'NOWCODER'
          ? '牛客'
          : 'Vjudge',
)

const sortedRanklist = computed(() => {
  return [...(info.value.ranklist || [])].sort((a, b) => {
    if (a.solved !== b.solved) {
      return b.solved - a.solved
    }
    return (a.penalty || 0) - (b.penalty || 0)
  })
})

const loadData = async () => {
  loading.value = true
  try {
    const res = await getTrainingDetailApi(id)
    info.value = res
  } finally {
    loading.value = false
  }
}

const handleRefresh = async () => {
  syncing.value = true
  try {
    const res = await refreshTrainingApi(id)
    info.value = res
    ElMessage.success('同步成功')
  } catch (e) {
    ElMessage.error(`同步失败，请检查 ${platformName.value} 连接: ${e}`)
  } finally {
    syncing.value = false
  }
}

const handleDelete = () => {
  ElMessageBox.confirm('确定删除该训练记录吗？', '提示', { type: 'warning' }).then(async () => {
    await deleteTrainingApi(id)
    ElMessage.success('已删除')
    router.back()
  })
}

const clearImport = () => {
  workbookFile.value = null
  preview.value = null
  uploadError.value = ''
  checkingFile.value = false
}

const downloadTemplate = async () => {
  downloadingTemplate.value = true
  try {
    downloadBlob(await getTrainingImportTemplateApi(id), '训练成绩导入模板.xlsx')
  } catch {
    uploadError.value = '模板下载失败，请重新下载'
  } finally {
    downloadingTemplate.value = false
  }
}

const selectWorkbook = async (event: Event) => {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  clearImport()
  if (!file) return
  if (!/\.xlsx$/i.test(file.name) || file.size > 5 * 1024 * 1024) {
    input.value = ''
    uploadError.value = '请选择 5 MB 以内的 .xlsx 模板文件'
    return
  }
  workbookFile.value = file
  checkingFile.value = true
  try {
    const result = await previewTrainingImportApi(id, file)
    if (workbookFile.value === file) preview.value = result
  } catch (error: any) {
    if (workbookFile.value === file) {
      input.value = ''
      uploadError.value = error.response?.data?.message || error.message || '成绩校验失败'
    }
  } finally {
    if (workbookFile.value === file) checkingFile.value = false
  }
}

const handleImport = async () => {
  if (!workbookFile.value || !preview.value || importing.value) return

  importing.value = true
  try {
    const res = await importTrainingDataApi(id, workbookFile.value)
    info.value = res
    ElMessage.success('导入成功')
    importDialogVisible.value = false
  } catch (error: any) {
    uploadError.value = error.response?.data?.message || error.message || '成绩导入失败'
  } finally {
    importing.value = false
  }
}

const getProblemLabel = (index: number) => {
  let result = ''
  let current = index

  while (current > 0) {
    current -= 1
    result = String.fromCharCode(65 + (current % 26)) + result
    current = Math.floor(current / 26)
  }

  return result
}

const isAC = (row: any, index: number) => {
  const status = row.problemStatus || {}
  if (info.value.platform === 'ASSOCIATION_BOARD') return Boolean(status[String(index)]?.accepted)
  const label = getProblemLabel(index + 1)
  return Boolean(
    status[String(index)]?.accepted ||
      status[label]?.accepted ||
      status[label.toLowerCase()]?.accepted,
  )
}

const boardProblemTip = (row: any, index: number) => {
  const problem = info.value.associationBoardProblems?.[index]
  if (row.isProblemSetter) return `${problem?.id || ''} ${problem?.name || ''}：出题人默认完成`
  const status = row.problemStatus?.[String(index)]
  return `${problem?.id || ''} ${problem?.name || ''}：${status?.status || 'NONE'}，得分 ${status?.score || 0} / ${status?.fullScore || 0}`
}
const vpProblemTip = (row: any, index: number) => {
  if (row.isProblemSetter) return '出题人默认完成全部题目'
  const status = row.problemStatus?.[String(index)]
  return status?.contestAccepted
    ? '赛中通过'
    : status?.practiceAccepted
      ? `赛后补题${info.value.vpIncludePractice ? '，计入达标' : '，未计入赛中成绩'}`
      : '尚未通过'
}

const getProblemCellClass = (row: any, index: number) =>
  info.value.platform === 'VP_SYSTEM' && row.problemStatus?.[String(index)]?.practiceAccepted
    ? 'is-practice'
    : isAC(row, index)
      ? 'is-ac'
      : ''

const getRowTarget = (row: any) => {
  if (Number.isFinite(Number(row.targetCount)) && Number(row.targetCount) > 0) {
    return Number(row.targetCount)
  }
  if (row.trainingTeam === 'First') return info.value.targetCountFirst ?? info.value.targetCount
  if (row.trainingTeam === 'Second') return info.value.targetCountSecond ?? info.value.targetCount
  return info.value.targetCount
}

const getScoreClass = (row: any) => {
  if (row.isAK) return 'text-ak'
  if (row.isPassed) return 'text-pass'
  return 'text-gray'
}

const formatDuration = (seconds: number) => {
  if (!seconds) return '00:00:00'
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const s = seconds % 60
  const pad = (n: number) => n.toString().padStart(2, '0')
  return `${pad(h)}:${pad(m)}:${pad(s)}`
}

onMounted(loadData)
</script>

<style scoped>
.problem-cell.is-practice {
  background: #eaf2ff;
  color: #365fa0;
}
.setter-card :deep(.el-card__body) {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}
.setter-label {
  color: #566476;
  font-size: 14px;
  font-weight: 600;
}
.setter-badge {
  margin: 4px;
}
.page-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
}
.left,
.right {
  display: flex;
  align-items: center;
  gap: 8px;
}
.right {
  flex-wrap: wrap;
  justify-content: flex-end;
}
.target-card :deep(.el-card__body) {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
}
.target-tip,
.target-text {
  color: #909399;
  font-size: 12px;
}
.target-text {
  margin-top: 4px;
}
.title {
  font-size: 20px;
  font-weight: bold;
}
.mr-4 {
  margin-right: 16px;
}
.mt-4 {
  margin-top: 16px;
}
.font-bold {
  font-weight: bold;
}
.problem-cell {
  width: 100%;
  height: 30px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 4px;
}
.is-ac {
  background-color: #e1f3d8;
  color: #67c23a;
  font-weight: bold;
}
.text-ak {
  color: #e6a23c;
  font-weight: bold;
  font-size: 16px;
}
.text-pass {
  color: #67c23a;
  font-weight: bold;
}
.text-gray {
  color: #909399;
}
.score-import {
  display: grid;
  justify-items: start;
  gap: 12px;
}
.score-import label {
  margin-top: 8px;
  font-weight: 600;
}

@media (max-width: 768px) {
  .page-header {
    align-items: flex-start;
    flex-direction: column;
  }
  .left,
  .right {
    width: 100%;
  }
  .right {
    justify-content: flex-start;
  }
  .title {
    font-size: 18px;
  }
}
</style>
