export type Role = 'ADMIN' | 'PETUGAS' | 'ANGGOTA';

export type SessionUser = {
  id: number;
  name: string;
  email: string;
  role: Role;
  permissions?: string[];
  isActive?: boolean;
  member?: { id: number; memberNumber: string; status: string } | null;
};

export type PageMeta = {
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
};

export type ApiErrorItem = { field?: string; message: string };

export type ApiEnvelope<T> = {
  success: boolean;
  message: string;
  data: T;
  meta: PageMeta | Record<string, unknown> | null;
  errors?: ApiErrorItem[];
};

export class ApiError extends Error {
  status: number;
  errors: ApiErrorItem[];

  constructor(message: string, status: number, errors: ApiErrorItem[] = []) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.errors = errors;
  }
}

type RequestOptions = Omit<RequestInit, 'body'> & { body?: unknown };

export async function api<T>(path: string, options: RequestOptions = {}): Promise<ApiEnvelope<T>> {
  const headers = new Headers(options.headers);
  let body: BodyInit | undefined;
  if (options.body !== undefined) {
    headers.set('Content-Type', 'application/json');
    body = JSON.stringify(options.body);
  }
  const configuredBase = (import.meta.env.VITE_API_URL ?? '').trim().replace(/\/+$/, '');
  const apiBase = `${configuredBase}/api/v1`;
  const response = await fetch(`${apiBase}${path.startsWith('/') ? path : `/${path}`}`, {
    ...options,
    body,
    headers,
    credentials: 'include',
  });
  const text = await response.text();
  let payload: Partial<ApiEnvelope<T>> = {};
  if (text) {
    try {
      payload = JSON.parse(text) as ApiEnvelope<T>;
    } catch {
      throw new ApiError('Respons server tidak dapat dibaca.', response.status);
    }
  }
  if (!response.ok || payload.success === false) {
    throw new ApiError(payload.message ?? 'Terjadi kesalahan pada server.', response.status, payload.errors ?? []);
  }
  return payload as ApiEnvelope<T>;
}

export async function getData<T>(path: string, options: RequestOptions = {}): Promise<T> {
  return (await api<T>(path, options)).data;
}

export function qs(params: Record<string, string | number | boolean | undefined | null>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') search.set(key, String(value));
  }
  const text = search.toString();
  return text ? `?${text}` : '';
}

export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error) return error.message;
  return 'Terjadi kesalahan yang tidak diketahui.';
}

export function isForbidden(error: unknown): boolean {
  return error instanceof ApiError && error.status === 403;
}

export const PAGE_SIZE = 10;

export function clientMeta(totalItems: number, page: number, pageSize: number = PAGE_SIZE): PageMeta {
  return {
    page,
    pageSize,
    totalItems,
    totalPages: Math.max(1, Math.ceil(totalItems / pageSize)),
  };
}

export function slicePage<T>(items: T[], page: number, pageSize: number = PAGE_SIZE): T[] {
  return items.slice((page - 1) * pageSize, page * pageSize);
}
