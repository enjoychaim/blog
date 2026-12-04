import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import matter from 'gray-matter';
import MarkdownIt from 'markdown-it';
import sanitizeHtml from 'sanitize-html';
import type { Collection, CollectionData, Project, Repository, Snapshot, UsageStatus } from '../src/lib/model';

const markdown = new MarkdownIt({ html: false, linkify: false });
const emptyPersonal: Pick<Project, 'category' | 'tags' | 'status' | 'summary' | 'reason' | 'scenario' | 'notesHtml' | 'notesText'> = {
  category: null, tags: [], status: null, summary: '', reason: '', scenario: '', notesHtml: '', notesText: '',
};

function fail(path: string, field: string, detail: string): never {
  throw new Error(`${path}: ${field}: ${detail}`);
}

function object(value: unknown, path: string, field: string): Record<string, unknown> {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) fail(path, field, 'expected an object');
  return value as Record<string, unknown>;
}

function string(value: unknown, path: string, field: string): string {
  if (typeof value !== 'string' || !value.trim()) fail(path, field, 'expected a non-empty string');
  return value;
}

function nullableString(value: unknown, path: string, field: string): string | null {
  if (value === null || typeof value === 'string') return value;
  return fail(path, field, 'expected a string or null');
}

function date(value: unknown, path: string, field: string): string {
  const result = string(value, path, field);
  if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?Z$/.test(result) || !Number.isFinite(Date.parse(result))) fail(path, field, 'expected an ISO UTC timestamp');
  return result;
}

export function validateRepository(value: unknown, path: string): Repository {
  const r = object(value, path, 'repository');
  if (!Number.isSafeInteger(r.id) || (r.id as number) <= 0) fail(path, 'id', 'expected a positive safe integer');
  const owner = string(r.owner, path, 'owner');
  const name = string(r.name, path, 'name');
  const fullName = string(r.fullName, path, 'fullName');
  if (fullName !== `${owner}/${name}`) fail(path, 'fullName', 'must match owner/name');
  const htmlUrl = string(r.htmlUrl, path, 'htmlUrl');
  try {
    const url = new URL(htmlUrl);
    if (url.protocol !== 'https:' || url.hostname !== 'github.com' || url.username || url.password || url.port) throw new Error();
  } catch { fail(path, 'htmlUrl', 'expected an HTTPS GitHub URL'); }
  if (!Number.isSafeInteger(r.stargazersCount) || (r.stargazersCount as number) < 0) fail(path, 'stargazersCount', 'expected a non-negative safe integer');
  if (typeof r.starred !== 'boolean') fail(path, 'starred', 'expected a boolean');
  return { id: r.id as number, owner, name, fullName, htmlUrl,
    description: nullableString(r.description, path, 'description'), language: nullableString(r.language, path, 'language'),
    stargazersCount: r.stargazersCount as number, updatedAt: date(r.updatedAt, path, 'updatedAt'),
    starredAt: r.starredAt === null ? null : date(r.starredAt, path, 'starredAt'), starred: r.starred };
}

export function validateSnapshot(value: unknown, path = 'data/github-stars.json'): Snapshot {
  const data = object(value, path, 'snapshot');
  if (data.schemaVersion !== 1) fail(path, 'schemaVersion', 'expected 1');
  const account = string(data.account, path, 'account');
  const lastSuccessfulSyncAt = data.lastSuccessfulSyncAt === null ? null : date(data.lastSuccessfulSyncAt, path, 'lastSuccessfulSyncAt');
  if (!Array.isArray(data.repositories)) fail(path, 'repositories', 'expected an array');
  const ids = new Set<number>();
  const repositories = data.repositories.map((entry, index) => {
    const repo = validateRepository(entry, `${path}: repositories[${index}]`);
    if (ids.has(repo.id)) fail(path, 'repositories', `duplicate id ${repo.id}`);
    ids.add(repo.id);
    return repo;
  });
  return { schemaVersion: 1, account, lastSuccessfulSyncAt, repositories };
}

async function jsonFile(path: string): Promise<unknown> {
  try { return JSON.parse(await readFile(path, 'utf8')); }
  catch (error) { throw new Error(`${path}: ${error instanceof Error ? error.message : 'cannot read JSON'}`); }
}

export async function readSnapshot(root: string): Promise<Snapshot> {
  const path = join(root, 'data/github-stars.json');
  return validateSnapshot(await jsonFile(path), path);
}

function validateCollections(value: unknown, path: string): Collection[] {
  if (!Array.isArray(value)) fail(path, 'collections', 'expected an array');
  const ids = new Set<string>();
  return value.map((entry, index) => {
    const item = object(entry, path, `[${index}]`);
    const id = string(item.id, path, `[${index}].id`);
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id)) fail(path, `[${index}].id`, 'expected a lowercase identifier');
    if (id === 'unfiled') fail(path, `[${index}].id`, 'unfiled is reserved for uncategorized repositories');
    if (ids.has(id)) fail(path, `[${index}].id`, `duplicate id ${id}`);
    ids.add(id);
    const name = string(item.name, path, `[${index}].name`);
    const color = string(item.color, path, `[${index}].color`);
    if (!/^#[0-9a-f]{6}$/i.test(color)) fail(path, `[${index}].color`, 'expected a six-digit hex color');
    return { id, name, color };
  });
}

function personal(content: string, path: string, categories: Set<string>): Pick<Project, 'category' | 'tags' | 'status' | 'summary' | 'reason' | 'scenario' | 'notesHtml' | 'notesText'> {
  let parsed: matter.GrayMatterFile<string>;
  try {
    parsed = matter(content, { engines: { javascript: () => { throw new Error('JavaScript front matter is not supported'); } } });
  } catch (error) { throw new Error(`${path}: front matter: ${error instanceof Error ? error.message : 'invalid YAML'}`); }
  const data = parsed.data;
  for (const key of Object.keys(data)) if (!['category', 'tags', 'status', 'summary', 'reason', 'scenario'].includes(key)) fail(path, key, 'unknown field');
  const optional = (key: string): string => {
    const value: unknown = data[key];
    if (value == null || value === '') return '';
    if (typeof value !== 'string') fail(path, key, 'expected a string');
    return value;
  };
  const category = optional('category') || null;
  if (category && !categories.has(category)) fail(path, 'category', `unknown category ${category}`);
  const statusValue = optional('status');
  if (statusValue && !['to-try', 'using', 'retired'].includes(statusValue)) fail(path, 'status', `invalid status ${statusValue}`);
  const rawTags: unknown = data.tags ?? [];
  if (!Array.isArray(rawTags)) fail(path, 'tags', 'expected an array');
  const tags = [...new Set(rawTags.map((tag, index) => string(tag, path, `tags[${index}]`).trim()))];
  const notesHtml = sanitizeHtml(markdown.render(parsed.content), {
    allowedTags: ['p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'ul', 'ol', 'li', 'blockquote', 'pre', 'code', 'a', 'em', 'strong', 's', 'hr', 'br'],
    allowedAttributes: { a: ['href', 'title'] }, allowedSchemes: ['http', 'https', 'mailto'],
    allowProtocolRelative: false,
  });
  const notesText = markdown.utils.unescapeAll(sanitizeHtml(notesHtml, { allowedTags: [], allowedAttributes: {}, textFilter: text => text + ' ' })).replace(/\s+/g, ' ').trim();
  return { category, tags, status: (statusValue || null) as UsageStatus, summary: optional('summary'), reason: optional('reason'), scenario: optional('scenario'), notesHtml, notesText };
}

export async function buildCollection(root = process.cwd()): Promise<CollectionData> {
  const snapshot = await readSnapshot(root);
  const collectionsPath = join(root, 'content/collections.json');
  const collections = validateCollections(await jsonFile(collectionsPath), collectionsPath);
  const categoryNames = new Map(collections.map(c => [c.id, c.name]));
  const categories = new Set(categoryNames.keys());
  const repoIds = new Set(snapshot.repositories.map(r => r.id));
  const directory = join(root, 'content/repositories');
  let filenames: string[];
  try { filenames = await readdir(directory); }
  catch (error) { if ((error as NodeJS.ErrnoException).code === 'ENOENT') filenames = []; else throw error; }
  const content = new Map<number, Pick<Project, 'category' | 'tags' | 'status' | 'summary' | 'reason' | 'scenario' | 'notesHtml' | 'notesText'>>();
  for (const filename of filenames.sort()) {
    if (filename === '.gitkeep') continue;
    const path = join(directory, filename);
    if (!/^[1-9]\d*\.md$/.test(filename)) fail(path, 'filename', 'expected a positive repository ID followed by .md');
    const id = Number(filename.slice(0, -3));
    if (!Number.isSafeInteger(id) || !repoIds.has(id)) fail(path, 'id', 'no matching repository');
    content.set(id, personal(await readFile(path, 'utf8'), path, categories));
  }
  const projects = snapshot.repositories.map(repo => {
    const fields = content.get(repo.id) ?? emptyPersonal;
    const categoryName = fields.category ? categoryNames.get(fields.category) ?? '' : '';
    const searchText = [repo.owner, repo.name, repo.fullName, repo.description, fields.summary, fields.reason, fields.scenario, fields.notesText, categoryName, fields.category, ...fields.tags].filter(Boolean).join(' ').toLowerCase();
    return { ...repo, ...fields, searchText };
  });
  return { account: snapshot.account, lastSuccessfulSyncAt: snapshot.lastSuccessfulSyncAt, collections, projects };
}
