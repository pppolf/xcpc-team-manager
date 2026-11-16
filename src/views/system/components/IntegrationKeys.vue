<template>
  <section v-loading="loading">
    <el-alert v-if="error" :title="error" type="warning" :closable="false" class="key-error"
      ><el-button link type="primary" @click="loadStatus">重新加载</el-button></el-alert
    >
    <el-card v-for="service in services" :key="service.key" shadow="never" class="key-card">
      <template #header
        ><div class="key-heading">
          <strong>{{ service.title }}</strong
          ><el-tag :type="status[service.flag] ? 'success' : 'info'">{{
            status[service.flag] ? '已配置' : '未配置'
          }}</el-tag>
        </div></template
      >
      <p>{{ service.description }}</p>
      <el-input
        v-model="values[service.key]"
        type="password"
        show-password
        autocomplete="new-password"
        :placeholder="
          status[service.flag] ? '输入新密钥以更新，留空保留已保存的密钥' : service.placeholder
        "
        :disabled="saving === service.key"
      />
      <div class="key-footer">
        <span>密钥仅保存在后端，已保存的完整值不回传。</span
        ><el-button
          type="primary"
          :loading="saving === service.key"
          :disabled="!!error || !!saving"
          @click="save(service.key)"
          >{{ status[service.flag] ? '更新密钥' : '保存密钥' }}</el-button
        >
      </div>
    </el-card>
  </section>
</template>
<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import {
  getIntegrationKeysApi,
  setIntegrationKeyApi,
  type IntegrationKeyService,
  type IntegrationKeysStatus,
} from '@/api/config'
const services: {
  key: IntegrationKeyService
  flag: keyof IntegrationKeysStatus
  title: string
  description: string
  placeholder: string
}[] = [
  {
    key: 'association',
    flag: 'associationConfigured',
    title: '协会官网登录 appKey',
    description: '用于通过协会官网账号认证登录。请使用已启用“外部登录”权限的应用密钥。',
    placeholder: '输入协会官网分配的 appKey',
  },
  {
    key: 'cp-tracker',
    flag: 'cpTrackerConfigured',
    title: '协会官网 CP Tracker API Key',
    description:
      '用于读取绑定账号的 CP Tracker 解题记录和学期刷题统计。请在协会官网创建已启用“CP Tracker数据获取”权限的应用密钥。',
    placeholder: '输入协会官网 CP Tracker API Key',
  },
  {
    key: 'vp-history',
    flag: 'vpHistoryConfigured',
    title: 'VP System 历史数据只读 API Key',
    description:
      '在 VP System 的“网站设置 → 历史 VP 数据 API Key”中创建，用于查询已结束的个人或组队 VP 记录。',
    placeholder: '输入 VP 历史只读 API Key',
  },
]
const status = ref<IntegrationKeysStatus>({
  associationConfigured: false,
  cpTrackerConfigured: false,
  vpHistoryConfigured: false,
})
const values = reactive<Record<IntegrationKeyService, string>>({
  association: '',
  'cp-tracker': '',
  'vp-history': '',
})
const loading = ref(false)
const error = ref('')
const saving = ref<IntegrationKeyService | ''>('')
const loadStatus = async () => {
  loading.value = true
  error.value = ''
  try {
    status.value = await getIntegrationKeysApi()
  } catch {
    error.value = '密钥配置状态暂时无法读取，请重试。'
  } finally {
    loading.value = false
  }
}
const save = async (service: IntegrationKeyService) => {
  const key = values[service].trim()
  if (key.length < 20 || key.length > 512 || /\s/.test(key))
    return ElMessage.warning('请输入有效的服务密钥')
  saving.value = service
  try {
    await setIntegrationKeyApi(service, key)
    values[service] = ''
    ElMessage.success('密钥已保存')
    await loadStatus()
  } finally {
    saving.value = ''
  }
}
onMounted(loadStatus)
</script>
<style scoped>
.key-card {
  margin-bottom: 24px;
  border-radius: 12px;
}
.key-heading,
.key-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}
.key-card p {
  margin: 0 0 16px;
  color: #566476;
  font-size: 13px;
  line-height: 1.7;
}
.key-footer {
  margin-top: 14px;
}
.key-footer span {
  color: #697586;
  font-size: 12px;
}
.key-error {
  margin-bottom: 16px;
}
</style>
