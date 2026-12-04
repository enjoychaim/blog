import { computed, reactive, watch } from 'vue';
import type { Project, UsageStatus } from './model';

export type SortOrder = 'default' | 'stars' | 'name';
export interface BrowseState {
  query: string;
  category: string;
  status: UsageStatus | '';
  tag: string;
  language: string;
  sort: SortOrder;
  page: number;
  view: 'grid' | 'list';
}
export const PAGE_SIZE = 24;
export const statusLabels: Record<Exclude<UsageStatus, null>, string> = {
  'to-try': '待试用', using: '在用', retired: '不再使用',
};
const nameOrder = new Intl.Collator('en', { sensitivity: 'base', numeric: true });

export function sortProjects(projects: readonly Project[], sort: SortOrder): Project[] {
  return [...projects].sort((a, b) => {
    const difference = sort === 'stars' ? b.stargazersCount - a.stargazersCount
      : sort === 'name' ? nameOrder.compare(a.name, b.name)
      : (b.starredAt ? Date.parse(b.starredAt) : 0) - (a.starredAt ? Date.parse(a.starredAt) : 0);
    return difference || a.id - b.id;
  });
}

export function filterProjects(projects: readonly Project[], state: BrowseState): readonly Project[] {
  const query = state.query.trim().toLowerCase();
  if (!query && !state.category && !state.status && !state.tag && !state.language) return projects;
  return projects.filter(project =>
    (!query || project.searchText.includes(query)) &&
    (!state.category || (state.category === 'unfiled' ? !project.category : project.category === state.category)) &&
    (!state.status || project.status === state.status) &&
    (!state.tag || project.tags.includes(state.tag)) &&
    (!state.language || (project.language ?? '未标注') === state.language),
  );
}

export function collectionStats(projects: readonly Project[]) {
  let filed = 0;
  let using = 0;
  const categories: Record<string, number> = Object.create(null);
  for (const project of projects) {
    if (project.category) { filed++; categories[project.category] = (categories[project.category] ?? 0) + 1; }
    if (project.status === 'using') using++;
  }
  return { total: projects.length, filed, unfiled: projects.length - filed, using, categories };
}

export function useBrowse(projects: readonly Project[]) {
  const state = reactive<BrowseState>({ query: '', category: '', status: '', tag: '', language: '', sort: 'default', page: 1, view: 'grid' });
  const ordered = computed(() => sortProjects(projects, state.sort));
  const matches = computed(() => filterProjects(ordered.value, state));
  const pageCount = computed(() => Math.max(1, Math.ceil(matches.value.length / PAGE_SIZE)));
  const pageItems = computed(() => matches.value.slice((state.page - 1) * PAGE_SIZE, state.page * PAGE_SIZE));
  const hasFilters = computed(() => Boolean(state.query.trim() || state.category || state.status || state.tag || state.language));
  watch(() => [state.query, state.category, state.status, state.tag, state.language, state.sort], () => { state.page = 1; }, { flush: 'sync' });
  function reset() {
    Object.assign(state, { query: '', category: '', status: '', tag: '', language: '', page: 1 });
  }
  function goToPage(page: number) { state.page = Math.max(1, Math.min(page, pageCount.value)); }
  return { state, matches, pageItems, pageCount, hasFilters, reset, goToPage };
}

const palette = [
  ['#f1e9de', '#a08357'], ['#ece8f2', '#8e7aa5'], ['#ede8f6', '#9275b2'],
  ['#e4f2e7', '#59936c'], ['#eee8df', '#968260'], ['#e8ede8', '#647660'],
  ['#e9edf5', '#7a8daa'], ['#f3ebdf', '#b28e5c'], ['#efe8e3', '#a38675'],
  ['#e7edf5', '#708cae'], ['#eaf0df', '#839862'], ['#e4eeeb', '#709586'],
];
export function projectColors(id: number) {
  const [background, foreground] = palette[id % palette.length];
  return { '--icon-bg': background, '--icon-fg': foreground };
}
export function shortStars(count: number) { return count >= 1000 ? `${(count / 1000).toFixed(1)}k` : String(count); }
