import { clearSession, getApiBaseUrl, getSession, setSession } from './storage';
import type {
  AuthResponse,
  DomainRuleRequest,
  DomainRuleResponse,
  ExtractedMetadata,
  FeedbackItem,
  ImportResult,
  LinkRequest,
  LinkResponse,
  PagedResponse,
  PublicCollectionSummary,
  ShareCollectionRequest,
} from './types';

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function request<T>(
  path: string,
  options: RequestInit & { skipAuth?: boolean } = {},
): Promise<T> {
  const baseUrl = await getApiBaseUrl();
  const session = options.skipAuth ? null : await getSession();

  const headers = new Headers(options.headers);
  if (!headers.has('Content-Type') && options.body && !(options.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
  }
  if (session?.token) {
    headers.set('Authorization', `Bearer ${session.token}`);
  }

  const response = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers,
  });

  if (response.status === 401 && !options.skipAuth) {
    await clearSession();
    throw new ApiError('Sessão expirada. Faça login novamente.', 401);
  }

  if (!response.ok) {
    let message = `Erro ${response.status}`;
    try {
      const data = (await response.json()) as {
        detail?: string;
        message?: string;
        errors?: Record<string, string>;
      };
      if (data.errors) {
        const firstError = Object.values(data.errors)[0];
        if (firstError) message = firstError;
      } else if (data.detail) {
        message = data.detail;
      } else if (data.message) {
        message = data.message;
      }
    } catch {
      // ignora erro de parse em respostas sem JSON
    }
    throw new ApiError(message, response.status);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}

async function persistAuthIfComplete(data: AuthResponse): Promise<void> {
  if (data.token && !data.requiresTwoFactor && !data.requiresEmailVerification) {
    await setSession({
      token: data.token,
      user: {
        uuid: data.uuid,
        name: data.name,
        email: data.email,
        avatarUrl: data.avatarUrl,
        role: data.role,
      },
    });
  }
}

export async function login(email: string, password: string): Promise<AuthResponse> {
  const data = await request<AuthResponse>('/auth/login', {
    method: 'POST',
    skipAuth: true,
    body: JSON.stringify({ email, password }),
  });
  await persistAuthIfComplete(data);
  return data;
}

export async function register(
  name: string,
  email: string,
  password: string,
): Promise<AuthResponse> {
  const data = await request<AuthResponse>('/auth/register', {
    method: 'POST',
    skipAuth: true,
    body: JSON.stringify({ name, email, password }),
  });
  await persistAuthIfComplete(data);
  return data;
}

export async function verifyEmail(email: string, code: string): Promise<AuthResponse> {
  const data = await request<AuthResponse>('/auth/verify-email', {
    method: 'POST',
    skipAuth: true,
    body: JSON.stringify({ email, code }),
  });
  await persistAuthIfComplete(data);
  return data;
}

export async function resendVerification(email: string): Promise<void> {
  await request<unknown>('/auth/resend-verification', {
    method: 'POST',
    skipAuth: true,
    body: JSON.stringify({ email }),
  });
}

export async function verifyTwoFactor(email: string, code: string): Promise<AuthResponse> {
  const data = await request<AuthResponse>('/auth/verify-2fa', {
    method: 'POST',
    skipAuth: true,
    body: JSON.stringify({ email, code }),
  });
  await persistAuthIfComplete(data);
  return data;
}

export async function forgotPassword(email: string): Promise<void> {
  await request<unknown>('/auth/forgot-password', {
    method: 'POST',
    skipAuth: true,
    body: JSON.stringify({ email }),
  });
}

export async function resetPassword(
  email: string,
  code: string,
  newPassword: string,
): Promise<void> {
  await request<unknown>('/auth/reset-password', {
    method: 'POST',
    skipAuth: true,
    body: JSON.stringify({ email, code, newPassword }),
  });
}

export async function listLinks(params?: {
  q?: string;
  category?: string;
  page?: number;
  size?: number;
}): Promise<PagedResponse<LinkResponse>> {
  const search = new URLSearchParams();
  if (params?.q) search.set('q', params.q);
  if (params?.category) search.set('category', params.category);
  search.set('page', String(params?.page ?? 0));
  search.set('size', String(params?.size ?? 100));
  search.set('sort', 'createdAt,desc');
  return request<PagedResponse<LinkResponse>>(`/links?${search.toString()}`);
}

export async function createLink(payload: LinkRequest): Promise<LinkResponse> {
  return request<LinkResponse>('/links', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateLink(id: string, payload: LinkRequest): Promise<LinkResponse> {
  return request<LinkResponse>(`/links/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export async function deleteLink(id: string): Promise<void> {
  return request<void>(`/links/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export async function moveCategory(
  sourceCategory: string,
  targetParentCategory?: string,
): Promise<{ updated: number }> {
  return request<{ updated: number }>('/links/categories/move', {
    method: 'PATCH',
    body: JSON.stringify({
      sourceCategory,
      targetParentCategory: targetParentCategory || null,
    }),
  });
}

export async function previewLink(url: string): Promise<ExtractedMetadata> {
  const search = new URLSearchParams({ url });
  return request<ExtractedMetadata>(`/links/preview?${search.toString()}`);
}

export async function sendFeedback(
  type: 'IMPROVEMENT' | 'BUG',
  message: string,
): Promise<void> {
  await request<unknown>('/feedbacks', {
    method: 'POST',
    body: JSON.stringify({ type, message }),
  });
}

export async function listMyFeedbacks(
  page = 0,
  size = 20,
): Promise<PagedResponse<FeedbackItem>> {
  const search = new URLSearchParams({
    page: String(page),
    size: String(size),
    sort: 'createdAt,desc',
  });
  return request<PagedResponse<FeedbackItem>>(`/feedbacks/mine?${search.toString()}`);
}

export async function replyToFeedback(
  uuid: string,
  reply: string,
): Promise<FeedbackItem> {
  return request<FeedbackItem>(`/feedbacks/${encodeURIComponent(uuid)}/replies`, {
    method: 'POST',
    body: JSON.stringify({ reply }),
  });
}

export async function listDomainRules(): Promise<DomainRuleResponse[]> {
  return request<DomainRuleResponse[]>('/domain-rules');
}

export async function createDomainRule(
  payload: DomainRuleRequest,
): Promise<DomainRuleResponse> {
  return request<DomainRuleResponse>('/domain-rules', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateDomainRule(
  uuid: string,
  payload: DomainRuleRequest,
): Promise<DomainRuleResponse> {
  return request<DomainRuleResponse>(`/domain-rules/${encodeURIComponent(uuid)}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export async function deleteDomainRule(uuid: string): Promise<void> {
  return request<void>(`/domain-rules/${encodeURIComponent(uuid)}`, {
    method: 'DELETE',
  });
}

export async function listPublicCollections(): Promise<PublicCollectionSummary[]> {
  return request<PublicCollectionSummary[]>('/collections/public');
}

export async function publishPublicCollection(
  payload: ShareCollectionRequest,
): Promise<PublicCollectionSummary> {
  return request<PublicCollectionSummary>('/collections/public', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function unpublishPublicCollection(uuid: string): Promise<void> {
  return request<void>(`/collections/public/${encodeURIComponent(uuid)}`, {
    method: 'DELETE',
  });
}

export async function importPublicCollection(slug: string): Promise<ImportResult> {
  return request<ImportResult>(
    `/collections/public/${encodeURIComponent(slug)}/import`,
    { method: 'POST' },
  );
}

export async function getOAuth2Providers(): Promise<
  Record<'google' | 'facebook' | 'apple', boolean>
> {
  return request<Record<'google' | 'facebook' | 'apple', boolean>>('/auth/oauth2/providers', {
    skipAuth: true,
  });
}

export async function exchangeOAuth2Code(code: string): Promise<AuthResponse> {
  const data = await request<AuthResponse>('/auth/oauth2/exchange', {
    method: 'POST',
    skipAuth: true,
    body: JSON.stringify({ code }),
  });
  await setSession({
    token: data.token,
    user: {
      uuid: data.uuid,
      name: data.name,
      email: data.email,
      avatarUrl: data.avatarUrl,
      role: data.role,
    },
  });
  return data;
}
