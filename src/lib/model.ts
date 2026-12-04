export type UsageStatus = 'to-try' | 'using' | 'retired' | null;

export interface Repository {
  id: number;
  owner: string;
  name: string;
  fullName: string;
  htmlUrl: string;
  description: string | null;
  language: string | null;
  stargazersCount: number;
  updatedAt: string;
  starredAt: string | null;
  starred: boolean;
}

export interface Snapshot {
  schemaVersion: 1;
  account: string;
  lastSuccessfulSyncAt: string | null;
  repositories: Repository[];
}

export interface Collection {
  id: string;
  name: string;
  color: string;
}

export interface Project extends Repository {
  category: string | null;
  tags: string[];
  status: UsageStatus;
  summary: string;
  reason: string;
  scenario: string;
  notesHtml: string;
  notesText: string;
  searchText: string;
}

export interface CollectionData {
  account: string;
  lastSuccessfulSyncAt: string | null;
  collections: Collection[];
  projects: Project[];
}
