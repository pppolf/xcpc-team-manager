<template>
  <section class="association-honors" :class="{ 'is-compact': compact }" v-loading="loading">
    <div class="honor-toolbar">
      <span>来自协会官网荣誉墙 · 已认证 / 正式颁发</span>
      <div class="honor-actions">
        <el-link
          v-if="result?.profileUrl"
          :href="result.profileUrl"
          target="_blank"
          rel="noopener noreferrer"
          type="primary"
          >官网个人主页</el-link
        >
        <el-button link type="primary" :loading="loading" @click="loadData">刷新</el-button>
      </div>
    </div>
    <el-alert v-if="error" :title="error" type="warning" :closable="false" />
    <el-empty
      v-else-if="result && !result.linked"
      :image-size="72"
      description="尚未绑定协会官网账号"
    >
      <p class="binding-tip">请该队员退出后使用协会官网账号重新登录一次，自动绑定官网用户 ID。</p>
    </el-empty>
    <el-empty
      v-else-if="!loading && !result?.honors.length"
      :image-size="72"
      description="官网暂未公开认证荣誉"
    />
    <div v-else class="honor-list">
      <article
        v-for="item in visibleHonors"
        :key="item.id"
        class="honor-item"
        :class="`honor-${getHonorTone(item)}`"
      >
        <div class="honor-card-header">
          <div class="honor-icon">
            <el-icon><Trophy /></el-icon>
          </div>
          <div class="honor-tags">
            <span class="honor-source">{{ item.source }}</span>
            <span v-if="item.levelType" class="honor-level">{{ item.levelType }}</span>
          </div>
        </div>
        <div class="honor-content">
          <h3>{{ item.name }}</h3>
          <p v-if="item.levelName">{{ item.levelName }}</p>
        </div>
        <div class="honor-meta">
          <strong class="honor-rank">{{ item.rankType || '荣誉记录' }}</strong>
          <span>{{ item.awardDate || '日期未公开' }}</span>
        </div>
      </article>
    </div>
    <p v-if="compact && (result?.honors.length || 0) > 3" class="binding-tip">
      共 {{ result?.honors.length }} 项荣誉，完整信息可在个人主页查看。
    </p>
  </section>
</template>
<script setup lang="ts">
import { ref, computed, watch, onUnmounted } from 'vue'
import { Trophy } from '@element-plus/icons-vue'
import {
  getAssociationHonorsApi,
  type AssociationHonor,
  type AssociationHonors,
} from '@/api/association-honors'
import { useUserStore } from '@/stores/user'
const props = defineProps<{ userId?: string; compact?: boolean }>()
const userStore = useUserStore()
const userId = computed(() => props.userId || userStore.userInfo?._id || '')
const result = ref<AssociationHonors | null>(null)
const loading = ref(false)
const error = ref('')
let sequence = 0
const visibleHonors = computed(() =>
  props.compact ? result.value?.honors.slice(0, 3) || [] : result.value?.honors || [],
)
const getHonorTone = (item: AssociationHonor) => {
  const rank = item.rankType || item.levelName || ''
  if (/特等奖|一等奖|金奖|金牌|冠军|^第?一名$|gold|first\s*prize|champion/i.test(rank))
    return 'gold'
  if (/二等奖|银奖|银牌|亚军|^第?二名$|silver|second\s*prize/i.test(rank)) return 'silver'
  if (/三等奖|铜奖|铜牌|季军|^第?三名$|bronze|third\s*prize/i.test(rank)) return 'bronze'
  if (/优秀|优胜|荣誉|honorable|merit/i.test(rank)) return 'teal'
  return 'blue'
}
const loadData = async () => {
  const current = ++sequence
  error.value = ''
  if (!userId.value) {
    result.value = null
    loading.value = false
    return
  }
  loading.value = true
  try {
    const data = await getAssociationHonorsApi(userId.value)
    if (current === sequence) result.value = data
  } catch {
    if (current === sequence) {
      result.value = null
      error.value = '协会官网荣誉暂时无法读取，请稍后刷新。'
    }
  } finally {
    if (current === sequence) loading.value = false
  }
}
watch(
  userId,
  () => {
    result.value = null
    void loadData()
  },
  { immediate: true },
)
onUnmounted(() => {
  ++sequence
})
</script>
<style scoped>
.honor-toolbar,
.honor-actions,
.honor-card-header,
.honor-tags,
.honor-meta {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}
.honor-toolbar {
  justify-content: space-between;
  color: #697586;
  font-size: 12px;
  margin-bottom: 18px;
}
.honor-list {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 250px), 1fr));
  align-items: stretch;
  gap: 14px;
}
.honor-item {
  --honor-color: #365fa0;
  --honor-tint: #f1f6ff;
  --honor-border: #d5e2f5;
  --honor-icon-bg: #e2ecfc;
  display: flex;
  flex-direction: column;
  min-width: 0;
  gap: 16px;
  padding: 18px;
  border: 1px solid var(--honor-border);
  border-top: 3px solid var(--honor-color);
  border-radius: 14px;
  background: linear-gradient(145deg, var(--honor-tint), #fff 75%);
}
.honor-gold {
  --honor-color: #93620f;
  --honor-tint: #fff8e7;
  --honor-border: #eddaa6;
  --honor-icon-bg: #f8e8ba;
}
.honor-silver {
  --honor-color: #52657d;
  --honor-tint: #f3f6fb;
  --honor-border: #d6dfeb;
  --honor-icon-bg: #e3eaf3;
}
.honor-bronze {
  --honor-color: #97572f;
  --honor-tint: #fff5ed;
  --honor-border: #eacfbb;
  --honor-icon-bg: #f4dfcf;
}
.honor-teal {
  --honor-color: #247568;
  --honor-tint: #edf9f5;
  --honor-border: #c7e5dc;
  --honor-icon-bg: #d8eee6;
}
.honor-card-header {
  flex-wrap: nowrap;
  gap: 12px;
}
.honor-tags {
  min-width: 0;
  gap: 6px;
}
.honor-source,
.honor-level {
  border-radius: 5px;
  padding: 3px 7px;
  font-size: 11px;
  line-height: 1.4;
  overflow-wrap: anywhere;
}
.honor-source {
  color: #247568;
  background: #edf7f2;
}
.honor-level {
  color: #566476;
  background: #f0f3f7;
}
.honor-icon {
  flex: 0 0 42px;
  height: 42px;
  display: grid;
  place-items: center;
  border-radius: 12px;
  background: var(--honor-icon-bg);
  color: var(--honor-color);
  font-size: 22px;
}
.honor-content {
  min-width: 0;
  flex: 1;
}
.honor-content h3 {
  margin: 0 0 8px;
  font-size: 15px;
  color: #303133;
  line-height: 1.65;
  overflow-wrap: anywhere;
}
.honor-content p,
.binding-tip {
  color: #697586;
  font-size: 12px;
  line-height: 1.6;
}
.honor-meta {
  justify-content: space-between;
  gap: 8px;
  padding-top: 14px;
  border-top: 1px solid var(--honor-border);
  font-size: 12px;
  color: #697586;
}
.honor-rank {
  color: var(--honor-color);
  background: var(--honor-icon-bg);
  border-radius: 6px;
  padding: 5px 9px;
  overflow-wrap: anywhere;
}
.is-compact .honor-list {
  grid-template-columns: minmax(0, 1fr);
}
.is-compact .honor-item {
  padding: 16px;
  gap: 12px;
}
</style>
