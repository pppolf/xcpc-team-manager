<template>
  <el-card shadow="never" class="association-awards-card">
    <template #header><span>协会官网认证荣誉</span></template>
    <AssociationHonors :user-id="targetId" />
  </el-card>
</template>
<script setup lang="ts">
import AssociationHonors from '@/components/AssociationHonors.vue'
defineProps<{ targetId?: string }>()
</script>
