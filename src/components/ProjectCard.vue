<script setup lang="ts">
import type { Project } from '../lib/model';
import { projectColors, shortStars, statusLabels } from '../lib/browse';
import ShelfIcon from './ShelfIcon.vue';
defineProps<{ project: Project }>();
const emit = defineEmits<{ open: [project: Project, trigger: HTMLElement]; tag: [tag: string] }>();
const languageColors: Record<string, string> = { Swift: '#cf9e76', Rust: '#ac8d7a', PHP: '#a098bb', TypeScript: '#8aa3b6', Shell: '#a7b97d', JavaScript: '#d8bf71', Python: '#8eacbd' };
</script>
<template>
  <article class="project-card" :data-project-id="project.id">
    <div class="card-top"><span class="repo-icon" :style="projectColors(project.id)" aria-hidden="true">{{ project.name.slice(0, 1).toUpperCase() }}</span><div class="repo-heading"><button class="project-title" :aria-label="'查看 ' + project.name + ' 详情'" @click="emit('open', project, $event.currentTarget as HTMLElement)">{{ project.name }}</button><div class="owner mono">{{ project.fullName }}</div></div><a class="repo-github" :href="project.htmlUrl" target="_blank" rel="noopener noreferrer" :aria-label="'在 GitHub 打开 ' + project.name"><ShelfIcon name="arrow" /></a></div>
    <p class="description">{{ project.summary || project.description || '暂无介绍' }}</p>
    <div class="personal-note" :class="{ pending: !project.reason && !project.scenario }"><span>{{ project.reason ? '收藏理由' : project.scenario ? '适用场景' : '尚未补充收藏理由' }}</span>{{ project.reason || project.scenario || '先留住好奇，再记下它能解决的问题。' }}</div>
    <div class="tags"><button v-for="tag in project.tags" :key="tag" class="tag" :data-tag="tag" :aria-label="'筛选标签 ' + tag" @click="emit('tag', tag)">{{ tag }}</button></div>
    <div class="card-bottom"><span class="language" :style="{ '--lang-color': languageColors[project.language ?? ''] ?? '#a4adba' }">{{ project.language || '未标注' }}</span><span class="stars"><ShelfIcon name="star" />{{ shortStars(project.stargazersCount) }}</span><span class="status" :class="project.status ?? 'unset'">{{ project.status ? statusLabels[project.status] : '尚未设置' }}</span><span v-if="!project.starred" class="unstarred">已取消收藏</span></div>
  </article>
</template>
