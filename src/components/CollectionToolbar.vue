<script setup lang="ts">
import type { BrowseState } from '../lib/browse';
import ShelfIcon from './ShelfIcon.vue';
defineProps<{ state: BrowseState; tags: string[]; languages: string[]; hasFilters: boolean }>();
const emit = defineEmits<{ change: [patch: Partial<BrowseState>]; reset: [] }>();
const valueOf = (event: Event) => (event.target as HTMLInputElement | HTMLSelectElement).value;
</script>
<template>
  <div class="search-row">
    <div class="search"><ShelfIcon name="search" /><input id="collection-search" type="search" aria-label="搜索收藏" placeholder="搜索项目、用途，或笔记中的一句话…" autocomplete="off" :value="state.query" @input="emit('change', { query: valueOf($event) })"><kbd>/</kbd></div>
    <div class="view-switch" aria-label="显示方式"><VBtn id="grid-view" icon size="small" aria-label="卡片视图" :aria-pressed="state.view === 'grid'" @click="emit('change', { view: 'grid' })"><ShelfIcon name="grid" /></VBtn><VBtn id="list-view" icon size="small" aria-label="列表视图" :aria-pressed="state.view === 'list'" @click="emit('change', { view: 'list' })"><ShelfIcon name="list" /></VBtn></div>
  </div>
  <div class="filters">
    <select id="status-filter" aria-label="按使用状态筛选" :value="state.status" @change="emit('change', { status: valueOf($event) as BrowseState['status'] })"><option value="">所有使用状态</option><option value="to-try">待试用</option><option value="using">在用</option><option value="retired">不再使用</option></select>
    <select id="tag-filter" aria-label="按标签筛选" :value="state.tag" @change="emit('change', { tag: valueOf($event) })"><option value="">所有标签</option><option v-for="tag in tags" :key="tag" :value="tag">{{ tag }}</option></select>
    <select id="language-filter" aria-label="按语言筛选" :value="state.language" @change="emit('change', { language: valueOf($event) })"><option value="">所有语言</option><option v-for="language in languages" :key="language" :value="language">{{ language }}</option></select>
    <button v-if="hasFilters" id="reset" class="reset" @click="emit('reset')">清除筛选</button><span class="filter-tip">分类、状态与标签可以组合筛选</span>
  </div>
</template>
