export interface AuthResponse {
  token: string;
  uuid: string;
  name: string;
  email: string;
  avatarUrl?: string;
  role?: 'USER' | 'ADMIN';
  requiresTwoFactor?: boolean;
  requiresEmailVerification?: boolean;
}

export interface LinkRequest {
  title?: string;
  url: string;
  description?: string;
  category?: string;
  tags?: string[];
  favorite?: boolean;
  faviconUrl?: string;
}

export interface LinkResponse {
  id: string;
  title: string;
  url: string;
  description: string;
  category: string;
  tags: string[];
  faviconUrl: string;
  favorite: boolean;
  createdAt: string;
}

export interface ExtractedMetadata {
  title: string;
  description: string;
  faviconUrl: string;
}

export interface PageInfo {
  size: number;
  number: number;
  totalElements: number;
  totalPages: number;
}

export interface PagedResponse<T> {
  content: T[];
  page: PageInfo;
}

export type ThemeMode = 'dark' | 'light';
export type PrimaryColorId =
  | 'indigo'
  | 'blue'
  | 'sky'
  | 'teal'
  | 'emerald'
  | 'violet'
  | 'fuchsia'
  | 'amber'
  | 'orange'
  | 'rose';
export type SurfaceId =
  | 'slate'
  | 'zinc'
  | 'stone'
  | 'midnight'
  | 'ocean'
  | 'forest'
  | 'plum'
  | 'espresso';

export interface AppearancePrefs {
  theme: ThemeMode;
  primary: PrimaryColorId;
  surface: SurfaceId;
}

export interface SessionData {
  token: string;
  user: Omit<AuthResponse, 'token'>;
}

export interface BookmarkJobStatus {
  type: 'import' | 'export';
  status: 'running' | 'done' | 'error';
  current: number;
  total: number;
  message: string;
  updatedAt: number;
}

export interface SyncPrefs {
  syncZLinkToBrowser: boolean;
  syncBrowserToZLink: boolean;
}

export interface UiState {
  nav: 'tab' | 'all' | 'categories' | 'settings';
  expandedFolders: string[];
  search: string;
  onlyFavorites: boolean;
  selectedTag: string | null;
  sortBy: 'newest' | 'oldest' | 'title_asc' | 'title_desc';
  period: 'all' | 'today' | '7d' | '30d';
  scrollPositions: Partial<Record<'tab' | 'all' | 'categories' | 'settings', number>>;
}

export interface ImportResult {
  totalFound: number;
  imported: number;
  skipped: number;
}

export interface DomainRuleRequest {
  domainPattern: string;
  category?: string;
  tags?: string[];
  favorite?: boolean;
}

export interface DomainRuleResponse {
  id: string;
  domainPattern: string;
  category?: string;
  tags: string[];
  favorite: boolean;
  createdAt: string;
}

export type FeedbackType = 'IMPROVEMENT' | 'FEATURE' | 'BUG' | 'OTHER';
export type FeedbackStatus = 'NEW' | 'REVIEWING' | 'PLANNED' | 'DONE' | 'ARCHIVED';

export interface FeedbackReplyDto {
  id: string;
  authorRole: 'USER' | 'ADMIN';
  authorName: string;
  message: string;
  createdAt?: string | null;
}

export interface FeedbackItem {
  uuid: string;
  userUuid: string;
  userName: string;
  userEmail: string;
  type: FeedbackType;
  message: string;
  status: FeedbackStatus;
  adminReply?: string | null;
  repliedByName?: string | null;
  repliedAt?: string | null;
  replies?: FeedbackReplyDto[];
  createdAt: string;
  updatedAt: string;
}

export interface ShareCollectionRequest {
  id?: string;
  selectionMode?: 'CATEGORY' | 'CUSTOM';
  category?: string;
  linkIds?: string[];
  title?: string;
  description?: string;
  customSlug?: string;
  expiresAt?: string | null;
}

export interface PublicCollectionSummary {
  id: string;
  selectionMode?: 'CATEGORY' | 'CUSTOM';
  category: string;
  linkIds?: string[];
  slug: string;
  title: string;
  description?: string;
  active: boolean;
  expiresAt?: string;
  createdAt: string;
}
