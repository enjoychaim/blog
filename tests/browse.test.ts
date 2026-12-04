import { afterEach, describe, expect, it } from 'vitest';
import { effectScope, type EffectScope } from 'vue';
import { collectionStats, projectColors, sortProjects, useBrowse } from '../src/lib/browse';
import type { Project } from '../src/lib/model';
import { repository } from './helpers';

function project(id: number, fields: Partial<Project> = {}): Project {
  return { ...repository(id), category: null, tags: [], status: null, summary: '', reason: '', scenario: '', notesHtml: '', notesText: '', searchText: `owner repo${id} original description`, ...fields };
}
const scopes: EffectScope[] = [];
function browse(projects: Project[]) {
  const scope = effectScope();
  scopes.push(scope);
  return scope.run(() => useBrowse(projects))!;
}
afterEach(() => { for (const scope of scopes.splice(0)) scope.stop(); });

const examples = () => [
  project(1, { name: 'CodexBar', category: 'productivity', tags: ['macOS'], status: 'using', searchText: 'steipete codexbar 用量 视线边缘' }),
  project(2, { name: 'ui', category: 'dev-tools', tags: ['Vue', '组件库'], status: 'to-try', searchText: 'nuxt ui 组件库' }),
  project(3, { category: 'dev-tools', tags: ['Node.js'], language: 'JavaScript', status: 'using' }),
  project(4, { category: 'learning', status: 'retired', starred: false }),
  project(5, { tags: ['Vue'], language: null, notesText: '尚未分类的笔记', searchText: '尚未分类的笔记' }),
];

describe('collection browsing', () => {
  it('normalizes whitespace and case, and searches personal note content', () => {
    const { state, matches } = browse(examples());
    state.query = '  CODEXBAR  ';
    expect(matches.value.map(p => p.id)).toEqual([1]);
    state.query = '视线边缘';
    expect(matches.value.map(p => p.id)).toEqual([1]);
    state.query = '   ';
    expect(matches.value).toHaveLength(5);
  });

  it('uses the intersection of category, usage, tag, language and query', () => {
    const { state, matches } = browse(examples());
    Object.assign(state, { category: 'dev-tools', status: 'to-try', tag: 'Vue', language: 'TypeScript', query: 'nuxt' });
    expect(matches.value.map(p => p.id)).toEqual([2]);
    state.status = 'using';
    expect(matches.value).toEqual([]);
  });

  it('keeps category-less notes in unfiled and supports an unlabelled language', () => {
    const { state, matches } = browse(examples());
    Object.assign(state, { category: 'unfiled', language: '未标注' });
    expect(matches.value.map(p => p.id)).toEqual([5]);
  });

  it.each([['using', [1, 3]], ['to-try', [2]], ['retired', [4]]] as const)('matches %s independently from star visibility', (status, ids) => {
    const { state, matches } = browse(examples());
    state.status = status;
    expect(matches.value.map(p => p.id)).toEqual(ids);
  });

  it('reset restores all results but retains sort and view', () => {
    const { state, matches, reset, hasFilters } = browse(examples());
    Object.assign(state, { query: 'missing', category: 'learning', tag: 'Vue', language: 'Python', status: 'using', sort: 'name', view: 'list' });
    expect(matches.value).toHaveLength(0);
    reset();
    expect(matches.value).toHaveLength(5);
    expect(hasFilters.value).toBe(false);
    expect(state.sort).toBe('name');
    expect(state.view).toBe('list');
    expect(state.page).toBe(1);
  });

  it('reports full-collection statistics independently from the active filter', () => {
    const projects = examples();
    const { state, matches } = browse(projects);
    state.category = 'learning';
    expect(matches.value).toHaveLength(1);
    expect(collectionStats(projects)).toEqual({ total: 5, filed: 4, unfiled: 1, using: 2, categories: { productivity: 1, 'dev-tools': 2, learning: 1 } });
  });

  it('defaults to recent collection date, placing missing dates last with deterministic ties', () => {
    const projects = [project(4, { starredAt: null }), project(3, { starredAt: '2026-02-01T00:00:00Z' }), project(2), project(1), project(5, { starredAt: null })];
    expect(sortProjects(projects, 'default').map(p => p.id)).toEqual([3, 1, 2, 4, 5]);
  });

  it('sorts by stars or name without changing the input array', () => {
    const projects = [project(3, { name: 'Beta', stargazersCount: 4 }), project(2, { name: 'alpha', stargazersCount: 10 }), project(1, { name: 'Alpha', stargazersCount: 10 })];
    expect(sortProjects(projects, 'stars').map(p => p.id)).toEqual([1, 2, 3]);
    expect(sortProjects(projects, 'name').map(p => p.id)).toEqual([1, 2, 3]);
    expect(projects.map(p => p.id)).toEqual([3, 2, 1]);
  });

  it.each([24, 25])('paginates %i matching items after filtering', count => {
    const { pageItems, pageCount, matches, goToPage } = browse(Array.from({ length: count }, (_, i) => project(i + 1)));
    expect(matches.value).toHaveLength(count);
    expect(pageItems.value).toHaveLength(24);
    expect(pageCount.value).toBe(count === 24 ? 1 : 2);
    goToPage(2);
    expect(pageItems.value.map(p => p.id)).toEqual(count === 24 ? Array.from({ length: 24 }, (_, i) => i + 1) : [25]);
  });

  it('view changes preserve the current page, while search, filters and sorting reset it', () => {
    const { state, pageItems, goToPage } = browse(Array.from({ length: 25 }, (_, i) => project(i + 1)));
    goToPage(2);
    state.view = 'list';
    expect(state.page).toBe(2);
    expect(pageItems.value.map(p => p.id)).toEqual([25]);
    state.query = 'repo1';
    expect(state.page).toBe(1);
    state.query = '';
    goToPage(2);
    state.sort = 'stars';
    expect(state.page).toBe(1);
    goToPage(2);
    state.tag = 'missing';
    expect(state.page).toBe(1);
    expect(pageItems.value).toEqual([]);
  });

  it('handles a legitimately empty collection', () => {
    const { matches, pageItems, pageCount } = browse([]);
    expect(matches.value).toEqual([]);
    expect(pageItems.value).toEqual([]);
    expect(pageCount.value).toBe(1);
    expect(collectionStats([])).toMatchObject({ total: 0, filed: 0, using: 0 });
  });

  it('keeps repository colors stable through sorting and renaming', () => {
    const before = projectColors(527);
    const renamed = project(527, { name: 'new-name' });
    expect(projectColors(sortProjects([renamed], 'name')[0].id)).toEqual(before);
    expect(projectColors(528)).not.toEqual(before);
  });
});
