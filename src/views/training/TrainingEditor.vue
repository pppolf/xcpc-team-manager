<template>
  <el-dialog
    v-model="visible"
    :title="isEdit ? '编辑训练计划' : '新建训练计划'"
    width="560px"
    destroy-on-close
  >
    <el-form :model="form" label-width="108px">
      <el-form-item label="训练标题">
        <el-input v-model="form.title" placeholder="例如：牛客周赛 Round 144" />
      </el-form-item>

      <el-form-item label="类型">
        <el-radio-group v-model="form.type">
          <el-radio label="TRAINING">日常训练</el-radio>
          <el-radio label="ASSESSMENT">考核赛</el-radio>
        </el-radio-group>
      </el-form-item>

      <el-form-item label="所属计分学期" required>
        <el-select
          v-model="form.termId"
          :loading="loadingTerms"
          filterable
          placeholder="请选择本场训练的计分学期"
          style="width: 100%"
        >
          <el-option
            v-for="term in terms"
            :key="term._id"
            :label="term.termName"
            :value="term._id"
          />
        </el-select>
        <div class="oj-tip">
          按计分归属选择，可以选择上个学期；比赛举办时间不会改变所选计分学期。
        </div>
        <div v-if="!loadingTerms && !termsError && !terms.length" class="setter-search-error">
          请先在系统设置的学期管理中同步或添加学期。
        </div>
        <div v-if="termsError" class="setter-search-error">
          {{ termsError }} <el-button link type="primary" @click="loadTerms">重试</el-button>
        </div>
      </el-form-item>

      <el-form-item label="出题人">
        <el-select
          v-model="form.problemSetterIds"
          multiple
          filterable
          remote
          reserve-keyword
          :remote-method="searchProblemSetters"
          :loading="searchingSetters"
          placeholder="输入姓名、学号或账号搜索，可选择多人"
          no-data-text="未找到匹配队员，可继续输入搜索"
          style="width: 100%"
        >
          <el-option
            v-for="member in setterOptions"
            :key="member._id"
            :value="member._id"
            :label="`${member.realName}（${member.studentId || '未填学号'}）`"
          >
            {{ member.realName }} · {{ member.studentId || '未填学号' }}
            <span v-if="member.status === 'Retired'">（已退役）</span>
          </el-option>
        </el-select>
        <div class="oj-tip">出题人默认完成全部题目；取消选择后恢复实际同步或导入成绩。</div>
        <div v-if="setterSearchError" class="setter-search-error">{{ setterSearchError }}</div>
      </el-form-item>

      <el-form-item label="数据来源">
        <el-radio-group v-model="form.platform">
          <el-radio label="VJUDGE">Vjudge 自动抓取</el-radio>
          <el-radio label="NOWCODER">牛客周赛</el-radio>
          <el-radio label="CWNUOJ">协会 OJ</el-radio>
          <el-radio label="ASSOCIATION_BOARD">协会官网外榜</el-radio>
          <el-radio label="VP_SYSTEM">VP System 历史</el-radio>
          <el-radio label="LOCAL">手动导入</el-radio>
        </el-radio-group>
      </el-form-item>

      <el-form-item v-if="form.platform === 'VP_SYSTEM'" label="原站比赛链接">
        <el-input v-model="form.vpContestUrl" placeholder="例如：https://qoj.ac/contest/3617" />
        <div class="oj-tip">
          按队员已认证的官网用户 ID 导入各自最近一次已结束 VP；原站链接须与 VP 历史一致，不能填 VP
          房间链接。团队通过题目分别计入每位成员的个人训练统计。
        </div>
        <el-checkbox v-model="form.vpIncludePractice"
          >计入赛后补题（仍与赛中成绩分开展示）</el-checkbox
        >
        <div v-if="vpConfigError" class="setter-search-error">
          {{ vpConfigError }}
          <el-button link type="primary" @click="loadVpConfig">重新读取</el-button>
        </div>
        <div v-else-if="!loadingVpConfig && !vpConfigured" class="setter-search-error">
          请先到系统设置 → 数据接入与密钥中配置 VP 历史只读 API Key。<el-button
            link
            type="primary"
            @click="loadVpConfig"
            >刷新配置状态</el-button
          >
        </div>
      </el-form-item>

      <el-form-item v-if="form.platform === 'VJUDGE'" label="Vjudge ID">
        <el-input v-model="form.vjudgeContestId" placeholder="填写 URL 最后的数字，如 769279" />
      </el-form-item>

      <el-form-item v-if="form.platform === 'NOWCODER'" label="牛客 ID">
        <el-input v-model="form.nowcoderContestId" placeholder="填写牛客比赛 ID，如 135882" />
      </el-form-item>

      <el-form-item v-if="form.platform === 'CWNUOJ'" label="协会比赛链接">
        <el-input
          v-model="form.cwnuojContestUrl"
          placeholder="https://oj.cwnupaa.com/contest/比赛ID"
        />
        <div class="oj-tip">
          自动读取比赛时间和题数；标题可留空。按队员绑定的协会 OJ 数字 ID 同步比赛通过及赛后补题。
        </div>
      </el-form-item>

      <el-form-item v-if="form.platform === 'ASSOCIATION_BOARD'" label="官网外榜链接">
        <el-input
          v-model="form.associationBoardUrl"
          placeholder="https://www.cwnupaa.com/contest/board/外榜ID"
        />
        <div class="oj-tip">
          自动读取比赛时间和题目；标题可留空。通过登录验证后的协会官网用户 ID 匹配，学校 OJ ID
          不参与匹配。
        </div>
      </el-form-item>

      <el-form-item label="补题链接">
        <el-input v-model="form.practiceUrl" maxlength="2048" placeholder="可填写比赛详情页网址" />
        <div class="oj-tip">
          可指定队员点击「前往补题」时打开的网址。留空时，支持的平台会打开原比赛详情。
        </div>
      </el-form-item>

      <el-form-item v-if="!usesAssociationMetadata" label="开始时间">
        <el-date-picker
          v-model="form.startTime"
          type="datetime"
          placeholder="选择开始时间"
          style="width: 100%"
        />
      </el-form-item>

      <el-form-item v-if="!usesAssociationMetadata" label="时长(小时)">
        <el-input-number v-model="durationHours" :min="0.1" :max="9999" :step="0.5" />
      </el-form-item>

      <div class="target-grid">
        <el-form-item v-if="!usesImportedProblems" label="总题数">
          <el-input-number v-model="form.problemCount" :min="1" />
        </el-form-item>
        <el-form-item label="一队达标">
          <el-input-number v-model="form.targetCountFirst" :min="0" />
        </el-form-item>
        <el-form-item label="二队达标">
          <el-input-number v-model="form.targetCountSecond" :min="0" />
        </el-form-item>
      </div>
    </el-form>

    <template #footer>
      <el-button @click="visible = false">取消</el-button>
      <el-button type="primary" @click="submit" :loading="loading">
        {{ isEdit ? '保存修改' : '立即创建' }}
      </el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import { ref, computed, watch, onUnmounted } from 'vue'
import {
  createTrainingApi,
  updateTrainingApi,
  getProblemSetterOptionsApi,
  type ProblemSetterOption,
} from '@/api/training'
import { ElMessage } from 'element-plus'
import { getTermsApi, type TrainingTerm } from '@/api/terms'
import { getIntegrationKeysApi } from '@/api/config'

const emit = defineEmits(['success'])

const visible = ref(false)
const loading = ref(false)
const isEdit = ref(false)
const editId = ref('')
const durationHours = ref(5)

const createDefaultForm = () => ({
  title: '',
  practiceUrl: '',
  type: 'TRAINING',
  termId: '',
  problemSetterIds: [] as string[],
  platform: 'VJUDGE',
  vjudgeContestId: '',
  nowcoderContestId: '',
  cwnuojContestUrl: '',
  associationBoardUrl: '',
  vpContestUrl: '',
  vpIncludePractice: false,
  startTime: new Date(),
  problemCount: 10,
  targetCount: 5,
  targetCountFirst: 5,
  targetCountSecond: 3,
  duration: 0,
})

const form = ref(createDefaultForm())
const vpConfigured = ref(false)
const loadingVpConfig = ref(false)
const vpConfigError = ref('')
const loadVpConfig = async () => {
  loadingVpConfig.value = true
  vpConfigError.value = ''
  try {
    vpConfigured.value = (await getIntegrationKeysApi()).vpHistoryConfigured
  } catch {
    vpConfigError.value = 'VP 接入配置暂时无法读取。'
  } finally {
    loadingVpConfig.value = false
  }
}
const terms = ref<TrainingTerm[]>([])
const loadingTerms = ref(false)
const termsError = ref('')
let termRequestSequence = 0
const loadTerms = async () => {
  const current = ++termRequestSequence
  loadingTerms.value = true
  termsError.value = ''
  try {
    const result = await getTermsApi()
    if (current !== termRequestSequence) return
    terms.value = result.terms
    if (visible.value && !isEdit.value && !form.value.termId) {
      form.value.termId = terms.value[0]?._id || ''
    }
  } catch {
    if (current === termRequestSequence) termsError.value = '学期选项加载失败，请重试。'
  } finally {
    if (current === termRequestSequence) loadingTerms.value = false
  }
}
const searchingSetters = ref(false)
const setterSearchError = ref('')
const setterMatches = ref<ProblemSetterOption[]>([])
const setterCache = ref<Record<string, ProblemSetterOption>>({})
let setterSearchSequence = 0
let setterSearchTimer: ReturnType<typeof setTimeout> | undefined
const setterOptions = computed(() => {
  const selected = form.value.problemSetterIds.map(
    (id) =>
      setterCache.value[id] || {
        _id: id,
        realName: '已删除队员',
        studentId: id,
        status: '',
      },
  )
  return [
    ...new Map(
      [...selected, ...setterMatches.value].map((member) => [member._id, member]),
    ).values(),
  ]
})
const searchProblemSetters = (keyword: string) => {
  clearTimeout(setterSearchTimer)
  const current = ++setterSearchSequence
  searchingSetters.value = true
  setterSearchError.value = ''
  setterMatches.value = []
  setterSearchTimer = setTimeout(async () => {
    try {
      const members = await getProblemSetterOptionsApi(keyword)
      if (current !== setterSearchSequence) return
      setterMatches.value = members
      for (const member of members) setterCache.value[member._id] = member
    } catch {
      if (current === setterSearchSequence)
        setterSearchError.value = '搜索暂时失败，请重新输入关键词。'
    } finally {
      if (current === setterSearchSequence) searchingSetters.value = false
    }
  }, 250)
}
const cancelSetterSearch = () => {
  ++setterSearchSequence
  clearTimeout(setterSearchTimer)
  searchingSetters.value = false
}
watch(visible, (value) => {
  if (!value) cancelSetterSearch()
})
onUnmounted(cancelSetterSearch)
const usesAssociationMetadata = computed(() =>
  ['CWNUOJ', 'ASSOCIATION_BOARD'].includes(form.value.platform),
)
const usesImportedProblems = computed(
  () => usesAssociationMetadata.value || form.value.platform === 'VP_SYSTEM',
)

const open = (row?: any) => {
  cancelSetterSearch()
  setterCache.value = Object.fromEntries(
    (row?.problemSetters || []).map((member: ProblemSetterOption) => [member._id, member]),
  )
  setterMatches.value = []
  visible.value = true
  if (row) {
    isEdit.value = true
    editId.value = row._id
    const fallbackTarget = row.targetCount || 0
    form.value = {
      title: row.title,
      practiceUrl: row.practiceUrl || '',
      type: row.type,
      termId: row.termId || row.resolvedTermId || '',
      problemSetterIds: [...(row.problemSetterIds || [])],
      platform: row.platform,
      vjudgeContestId: row.vjudgeContestId || '',
      nowcoderContestId: row.nowcoderContestId || '',
      cwnuojContestUrl: row.cwnuojContestUrl || '',
      associationBoardUrl: row.associationBoardUrl || '',
      vpContestUrl: row.vpContestUrl || '',
      vpIncludePractice: Boolean(row.vpIncludePractice),
      startTime: new Date(row.startTime),
      problemCount: row.problemCount,
      targetCount: fallbackTarget,
      targetCountFirst: row.targetCountFirst ?? fallbackTarget,
      targetCountSecond: row.targetCountSecond ?? fallbackTarget,
      duration: row.duration,
    }
    durationHours.value = parseFloat((row.duration / 3600).toFixed(1))
  } else {
    isEdit.value = false
    editId.value = ''
    form.value = createDefaultForm()
    durationHours.value = 5
  }
  searchProblemSetters('')
  void loadTerms()
  void loadVpConfig()
}

defineExpose({ open })

const normalizePlatformIds = () => {
  if (form.value.platform !== 'CWNUOJ') form.value.cwnuojContestUrl = ''
  if (form.value.platform !== 'ASSOCIATION_BOARD') form.value.associationBoardUrl = ''
  if (form.value.platform !== 'VP_SYSTEM') {
    form.value.vpContestUrl = ''
    form.value.vpIncludePractice = false
  }
  if (form.value.platform === 'VJUDGE') {
    form.value.nowcoderContestId = ''
  } else if (form.value.platform === 'NOWCODER') {
    form.value.vjudgeContestId = ''
  } else {
    form.value.vjudgeContestId = ''
    form.value.nowcoderContestId = ''
  }
}

const submit = async () => {
  if (loadingTerms.value) return ElMessage.warning('学期信息正在加载，请稍后保存')
  if (!form.value.termId || !terms.value.some((term) => term._id === form.value.termId))
    return ElMessage.warning('请选择所属计分学期')
  if (form.value.platform === 'VP_SYSTEM') {
    if (loadingVpConfig.value || !vpConfigured.value || vpConfigError.value)
      return ElMessage.warning('请先在系统设置中完成 VP 历史密钥配置')
    if (!form.value.vpContestUrl.trim()) return ElMessage.warning('请输入 VP 历史中的原站比赛链接')
  }
  if (!usesAssociationMetadata.value && !form.value.title.trim())
    return ElMessage.warning('请输入标题')
  if (form.value.platform === 'ASSOCIATION_BOARD') {
    try {
      const url = new URL(form.value.associationBoardUrl.trim())
      if (
        !['https://www.cwnupaa.com', 'https://cwnupaa.com'].includes(url.origin) ||
        url.username ||
        url.password ||
        !/^\/contest\/board\/[1-9]\d{0,18}\/?$/.test(url.pathname)
      )
        throw new Error()
    } catch {
      return ElMessage.warning('请输入正确的协会官网外榜链接')
    }
  }
  if (form.value.platform === 'CWNUOJ') {
    try {
      const url = new URL(form.value.cwnuojContestUrl.trim())
      if (
        url.origin !== 'https://oj.cwnupaa.com' ||
        url.username ||
        url.password ||
        !/^\/contest\/[a-f\d]{24}\/?$/i.test(url.pathname)
      )
        throw new Error()
    } catch {
      return ElMessage.warning('请输入正确的协会 OJ 比赛链接')
    }
  }
  if (form.value.platform === 'VJUDGE' && !form.value.vjudgeContestId) {
    return ElMessage.warning('请输入 Vjudge 比赛 ID')
  }
  if (form.value.platform === 'NOWCODER' && !form.value.nowcoderContestId) {
    return ElMessage.warning('请输入牛客比赛 ID')
  }

  loading.value = true
  try {
    form.value.duration = Math.floor(durationHours.value * 3600)
    form.value.targetCount = Math.min(form.value.targetCountFirst, form.value.targetCountSecond)
    normalizePlatformIds()

    if (isEdit.value) {
      await updateTrainingApi(editId.value, form.value)
      ElMessage.success('修改成功')
    } else {
      await createTrainingApi(form.value)
      ElMessage.success('创建成功')
    }

    visible.value = false
    emit('success')
  } catch (e) {
    console.error(e)
  } finally {
    loading.value = false
  }
}
</script>

<style scoped>
.oj-tip {
  color: #909399;
  font-size: 12px;
  line-height: 1.6;
  margin-top: 6px;
}
.setter-search-error {
  color: #b45309;
  font-size: 12px;
  margin-top: 6px;
}
.target-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(130px, 1fr));
  gap: 12px;
}

.target-grid :deep(.el-form-item) {
  align-items: center;
  margin-bottom: 0;
}

.target-grid :deep(.el-form-item__label) {
  width: auto !important;
  flex: 0 0 auto;
  padding-right: 8px;
}

.target-grid :deep(.el-form-item__content) {
  flex: 1 1 96px;
  min-width: 96px;
}

.target-grid :deep(.el-input-number) {
  width: 100%;
  min-width: 96px;
}

@media (max-width: 640px) {
  .target-grid {
    grid-template-columns: 1fr;
  }
}
</style>
