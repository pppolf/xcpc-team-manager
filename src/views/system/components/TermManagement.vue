<template>
  <section class="term-management">
    <div class="term-header">
      <div>
        <h3>学期管理</h3>
        <p>学期自开始日期起生效，持续到下一学期开始前；最新学期持续生效。</p>
      </div>
      <div class="term-actions">
        <el-button
          :icon="Refresh"
          :loading="syncing"
          :disabled="saving || loading"
          @click="syncTerms"
          >同步官网学期</el-button
        >
        <el-button type="primary" :icon="Plus" :disabled="syncing || loading" @click="openEditor()"
          >添加学期</el-button
        >
      </div>
    </div>
    <div class="sync-info">
      <span>官网同步会更新学期名称和开始日期，保留本地单独添加的学期。</span>
      <span v-if="catalog.lastSyncedAt">最近同步：{{ formatTime(catalog.lastSyncedAt) }}</span>
      <span v-else>尚未同步官网学期</span>
    </div>
    <el-alert
      v-if="loadError"
      :title="loadError"
      type="warning"
      :closable="false"
      class="term-load-error"
    >
      <el-button link type="primary" @click="loadTerms">重新加载</el-button>
    </el-alert>
    <el-table :data="pagedTerms" v-loading="loading || syncing" stripe class="term-table">
      <el-table-column label="官网 ID" width="90">
        <template #default="{ row }">{{ row.websiteTermId || '—' }}</template>
      </el-table-column>
      <el-table-column label="学期名称" min-width="180">
        <template #default="{ row }"
          ><el-tag effect="light">{{ row.termName }}</el-tag></template
        >
      </el-table-column>
      <el-table-column prop="startTime" label="开始日期" min-width="130" />
      <el-table-column label="状态" min-width="100">
        <template #default="{ row }">
          <el-tag :type="termStatus(row).type" effect="plain">{{ termStatus(row).text }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column label="来源" min-width="100">
        <template #default="{ row }">{{ row.websiteTermId ? '协会官网' : '本地添加' }}</template>
      </el-table-column>
      <el-table-column label="操作" width="90" fixed="right">
        <template #default="{ row }"
          ><el-button link type="primary" :icon="Edit" :disabled="syncing" @click="openEditor(row)"
            >编辑</el-button
          ></template
        >
      </el-table-column>
    </el-table>
    <div class="term-pagination">
      <el-pagination
        v-model:current-page="page"
        :page-size="10"
        :total="catalog.terms.length"
        layout="total, prev, pager, next"
      />
    </div>

    <el-dialog
      v-model="editorVisible"
      :title="editingId ? '编辑学期' : '添加学期'"
      width="480px"
      destroy-on-close
      :close-on-click-modal="!saving"
      :close-on-press-escape="!saving"
      :show-close="!saving"
    >
      <el-form label-position="top" :model="form" @submit.prevent="save">
        <el-form-item label="学期名称" required>
          <el-input
            v-model="form.termName"
            :disabled="!!editingId || saving"
            placeholder="例如：2026-2027-1"
            maxlength="11"
          />
          <div class="field-tip">
            使用“起始学年-结束学年-学期”，末位 1 / 2 表示上 / 下学期；创建后名称固定。
          </div>
        </el-form-item>
        <el-form-item label="开始日期" required>
          <el-date-picker
            v-model="form.startTime"
            type="date"
            value-format="YYYY-MM-DD"
            placeholder="选择开始日期"
            :disabled="saving"
            style="width: 100%"
          />
        </el-form-item>
        <div class="field-tip">
          只需设置开始日期；开始当天即归入本学期，下一个学期开始前均属于本学期。
        </div>
        <div v-if="editingIsWebsiteTerm" class="field-tip">
          该学期来自协会官网，下次同步会采用官网的最新开始日期。
        </div>
      </el-form>
      <template #footer>
        <el-button :disabled="saving" @click="editorVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="save">保存</el-button>
      </template>
    </el-dialog>
  </section>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import { Plus, Edit, Refresh } from '@element-plus/icons-vue'
import {
  getTermsApi,
  createTermApi,
  updateTermApi,
  syncTermsApi,
  type TrainingTerm,
  type TermCatalog,
  type TermInput,
} from '@/api/terms'
import { formatTime } from '@/utils/helps'

const catalog = ref<TermCatalog>({ terms: [], lastSyncedAt: null })
const loading = ref(false)
const loadError = ref('')
const syncing = ref(false)
const saving = ref(false)
const page = ref(1)
const pagedTerms = computed(() => catalog.value.terms.slice((page.value - 1) * 10, page.value * 10))
const editorVisible = ref(false)
const editingId = ref('')
const editingIsWebsiteTerm = ref(false)
const form = ref<TermInput>({ termName: '', startTime: '' })
const today = () =>
  new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Shanghai' }).format(new Date())
const termStatus = (term: TrainingTerm): { text: string; type: 'info' | 'success' | 'warning' } => {
  const date = today()
  if (date < term.startTime) return { text: '未开始', type: 'warning' }
  if (term.nextStartTime && date >= term.nextStartTime) return { text: '已结束', type: 'info' }
  return { text: '当前学期', type: 'success' }
}
const loadTerms = async () => {
  loading.value = true
  loadError.value = ''
  try {
    catalog.value = await getTermsApi()
  } catch {
    loadError.value = '学期信息暂时无法加载，请重试。'
  } finally {
    loading.value = false
  }
}
const syncTerms = async () => {
  syncing.value = true
  try {
    const result = await syncTermsApi()
    catalog.value = result
    loadError.value = ''
    page.value = 1
    ElMessage.success(
      `已同步官网 ${result.syncedCount} 个学期，新增 ${result.addedCount} 个、更新 ${result.updatedCount} 个`,
    )
  } finally {
    syncing.value = false
  }
}
const openEditor = (term?: TrainingTerm) => {
  editingId.value = term?._id || ''
  editingIsWebsiteTerm.value = Boolean(term?.websiteTermId)
  form.value = {
    termName: term?.termName || '',
    startTime: term?.startTime || '',
  }
  editorVisible.value = true
}
const save = async () => {
  if (saving.value) return
  const name = form.value.termName.trim()
  const years = /^(\d{4})-(\d{4})-[12]$/.exec(name)
  if (!years || Number(years[2]) !== Number(years[1]) + 1)
    return ElMessage.warning('请输入正确的学期名称，例如 2026-2027-1')
  if (!form.value.startTime) return ElMessage.warning('请选择开始日期')
  saving.value = true
  try {
    const data = { ...form.value, termName: name }
    catalog.value = editingId.value
      ? await updateTermApi(editingId.value, data)
      : await createTermApi(data)
    page.value = 1
    editorVisible.value = false
    ElMessage.success(editingId.value ? '学期已更新' : '学期已添加')
  } finally {
    saving.value = false
  }
}
onMounted(loadTerms)
</script>

<style scoped>
.term-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 18px;
  flex-wrap: wrap;
}
.term-header h3 {
  margin: 0 0 8px;
  font-size: 19px;
  color: #303133;
}
.term-header p,
.sync-info,
.field-tip {
  color: #697586;
  font-size: 12px;
  line-height: 1.7;
}
.term-header p {
  margin: 0;
}
.term-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}
.term-actions :deep(.el-button + .el-button) {
  margin-left: 0;
}
.sync-info {
  margin: 20px 0;
  padding: 12px 16px;
  background: #f5f8fc;
  border: 1px solid #e8edf4;
  border-radius: 10px;
  display: flex;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}
.term-load-error {
  margin-bottom: 16px;
}
.term-table {
  width: 100%;
}
.term-pagination {
  display: flex;
  justify-content: flex-end;
  margin-top: 20px;
  overflow-x: auto;
}
.field-tip {
  margin-top: 6px;
}
@media (max-width: 640px) {
  .term-actions {
    width: 100%;
  }
  .term-actions .el-button {
    flex: 1;
  }
}
</style>
