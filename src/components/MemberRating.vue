<template>
  <el-descriptions title="队员 Rating" :column="1" border>
    <el-descriptions-item label="综合 Rating">
      <strong>{{ user.rating ?? 0 }}</strong>
    </el-descriptions-item>
    <el-descriptions-item label="协会官网 Rating（50%）">
      {{ user.ratingInfo?.website ?? '暂无评分' }}
    </el-descriptions-item>
    <el-descriptions-item label="协会 OJ Rating（50%）">
      {{ user.ratingInfo?.cwnuoj ?? '暂无评分' }}
    </el-descriptions-item>
    <el-descriptions-item v-if="user.ratingInfo?.syncedAt" label="最近同步">
      {{ formatTime(user.ratingInfo.syncedAt) }}
    </el-descriptions-item>
  </el-descriptions>
  <p v-if="user.ratingInfo?.website == null || user.ratingInfo?.cwnuoj == null" class="rating-note">
    缺少的来源分按 0 计入综合 Rating。
  </p>
</template>

<script setup lang="ts">
import type { User } from '@/types/user'
import { formatTime } from '@/utils/helps'

defineProps<{ user: Pick<User, 'rating' | 'ratingInfo'> }>()
</script>

<style scoped>
.rating-note {
  color: var(--el-text-color-secondary);
  font-size: 13px;
  margin: 8px 0 0;
}
</style>
