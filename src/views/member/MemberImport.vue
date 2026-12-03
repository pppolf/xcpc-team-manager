<template>
  <el-card shadow="never">
    <template #header><h1 class="card-title">批量导入队员</h1></template>

    <el-result
      v-if="result"
      icon="success"
      title="导入完成"
      :sub-title="`新增 ${result.insertedCount} 名队员，更新 ${result.updatedCount} 名队员。`"
    >
      <template #extra>
        <el-button @click="resetImport">继续导入</el-button>
        <el-button type="primary" @click="router.push('/admin/member/list')">查看队员列表</el-button>
      </template>
    </el-result>

    <template v-else>
      <input ref="fileInput" type="file" accept=".xlsx" hidden @change="previewFile" />
      <template v-if="!rows.length">
        <section class="import-section">
          <h2>1. 下载并填写模板</h2>
          <p>保留前两行的列名和填写说明，从第 3 行开始填写，每行一名队员。</p>
          <el-button :icon="Download" :loading="downloading" @click="downloadTemplate">
            下载 Excel 模板
          </el-button>
        </section>
        <section class="import-section">
          <h2>2. 上传并预览</h2>
          <p>选择填好的 .xlsx 文件，每次最多 1000 名队员，文件大小上限为 5 MB。</p>
          <el-button type="primary" :icon="Upload" :loading="previewing" @click="fileInput?.click()">
            {{ previewing ? '正在校验' : '上传填写好的模板' }}
          </el-button>
        </section>
      </template>

      <template v-else>
        <div class="preview-header">
          <div>
            <h2>导入预览</h2>
            <p class="filename">{{ selectedFile?.name }} · 共 {{ rows.length }} 行</p>
          </div>
          <div class="actions">
            <el-button :disabled="importing" :loading="previewing" @click="fileInput?.click()">
              重新上传
            </el-button>
            <el-button
              type="primary"
              :loading="importing"
              :disabled="previewing || errorCount > 0"
              @click="submitImport"
            >
              确认导入
            </el-button>
          </div>
        </div>

        <div class="counts">
          <el-tag type="success">新增 {{ newCount }}</el-tag>
          <el-tag type="warning">更新 {{ updateCount }}</el-tag>
          <el-tag :type="errorCount ? 'danger' : 'info'">错误 {{ errorCount }}</el-tag>
        </div>
        <p v-if="errorCount" class="preview-note">请按下方行号修正表格，重新上传后再确认导入。</p>
        <p v-else-if="updateCount" class="preview-note">已有学号将更新基本资料，选填项留空会保留原值。</p>

        <el-table :data="rows" row-key="rowNumber" border max-height="500">
          <el-table-column prop="rowNumber" label="表格行号" width="90" />
          <el-table-column label="状态" width="85">
            <template #default="{ row }">
              <el-tag v-if="row.status === 'error'" type="danger">错误</el-tag>
              <el-tag v-else-if="row.status === 'update'" type="warning">更新</el-tag>
              <el-tag v-else type="success">新增</el-tag>
            </template>
          </el-table-column>
          <el-table-column prop="realName" label="姓名" min-width="100" />
          <el-table-column prop="studentId" label="学号" min-width="135" />
          <el-table-column prop="grade" label="年级" min-width="95" />
          <el-table-column prop="tsize" label="T恤尺码" width="90" />
          <el-table-column prop="message" label="校验说明" min-width="210" />
        </el-table>
      </template>

      <el-alert v-if="errorMessage" :title="errorMessage" type="error" :closable="false" show-icon />
    </template>
  </el-card>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { isAxiosError } from 'axios'
import { Download, Upload } from '@element-plus/icons-vue'
import {
  downloadMemberTemplateApi,
  importMembersApi,
  previewMemberImportApi,
  type MemberImportResult,
  type MemberImportRow,
} from '@/api/member-import'
import { downloadBlob } from '@/utils/download'

const router = useRouter()
const fileInput = ref<HTMLInputElement>()
const selectedFile = ref<File>()
const rows = ref<MemberImportRow[]>([])
const result = ref<MemberImportResult>()
const errorMessage = ref('')
const downloading = ref(false)
const previewing = ref(false)
const importing = ref(false)

const newCount = computed(() => rows.value.filter((row) => row.status === 'new').length)
const updateCount = computed(() => rows.value.filter((row) => row.status === 'update').length)
const errorCount = computed(() => rows.value.filter((row) => row.status === 'error').length)

function importError(error: unknown, fallback: string) {
  if (isAxiosError<{ message?: string }>(error)) return error.response?.data?.message || fallback
  return error instanceof Error ? error.message : fallback
}

async function downloadTemplate() {
  downloading.value = true
  errorMessage.value = ''
  try {
    downloadBlob(await downloadMemberTemplateApi(), '队员导入模板.xlsx')
  } catch (error) {
    errorMessage.value = importError(error, '模板下载失败，请重试。')
  } finally {
    downloading.value = false
  }
}

function resetImport() {
  result.value = undefined
  rows.value = []
  selectedFile.value = undefined
  errorMessage.value = ''
}

async function previewFile(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file || previewing.value || importing.value) return
  resetImport()
  if (!file.name.toLowerCase().endsWith('.xlsx')) {
    errorMessage.value = '请选择使用队员导入模板填写的 .xlsx 文件。'
    return
  }

  previewing.value = true
  try {
    const preview = await previewMemberImportApi(file)
    if (!preview.rows.length) {
      errorMessage.value = '表格中没有队员数据，请从第 3 行开始填写。'
      return
    }
    selectedFile.value = file
    rows.value = preview.rows
  } catch (error) {
    errorMessage.value = importError(error, '表格校验失败，请检查文件后重新上传。')
  } finally {
    previewing.value = false
  }
}

async function submitImport() {
  if (!selectedFile.value || errorCount.value || importing.value) return
  importing.value = true
  errorMessage.value = ''
  try {
    result.value = await importMembersApi(selectedFile.value)
    selectedFile.value = undefined
    rows.value = []
  } catch (error) {
    errorMessage.value = importError(error, '导入失败，请重新上传并确认。')
  } finally {
    importing.value = false
  }
}
</script>

<style scoped>
.card-title,
h2 {
  margin: 0;
  font-weight: 600;
}
.card-title {
  font-size: 18px;
}
h2 {
  font-size: 16px;
}
.import-section + .import-section {
  margin-top: 24px;
  padding-top: 24px;
  border-top: 1px solid var(--el-border-color-lighter);
}
p {
  margin: 8px 0 14px;
  color: var(--el-text-color-regular);
  font-size: 14px;
}
.preview-header,
.actions,
.counts {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}
.preview-header {
  justify-content: space-between;
  margin-bottom: 16px;
}
.filename {
  margin-bottom: 0;
  overflow-wrap: anywhere;
}
.actions .el-button + .el-button {
  margin-left: 0;
}
.counts {
  margin-bottom: 12px;
}
.el-alert {
  margin-top: 16px;
}
</style>
