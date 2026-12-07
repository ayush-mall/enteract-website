export const API_BASE =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

const ADMIN_TOKEN_KEY = "enteract_admin_bearer";

export function getPublicAssetPath(path: string): string {
  const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";
  return `${basePath}${path.startsWith("/") ? path : `/${path}`}`;
}

export function resolveMediaUrl(rawUrl: string): string {
  const trimmed = (rawUrl || "").trim();
  if (!trimmed) return "";
  if (trimmed.startsWith("blob:") || trimmed.startsWith("data:")) {
    return trimmed;
  }
  const normalizedHttp = trimmed.startsWith("http://enteract-website.onrender.com")
    ? `https://${trimmed.slice("http://".length)}`
    : trimmed;

  if (
    normalizedHttp.startsWith("/api/") ||
    normalizedHttp.startsWith("/uploads/")
  ) {
    return `${API_BASE}${normalizedHttp}`;
  }
  if (normalizedHttp.startsWith("/")) {
    return getPublicAssetPath(normalizedHttp);
  }
  return normalizedHttp;
}

function getStoredAdminToken(): string {
  if (typeof window === "undefined") return "";
  try {
    return window.sessionStorage.getItem(ADMIN_TOKEN_KEY) || "";
  } catch {
    return "";
  }
}

function setStoredAdminToken(token: string): void {
  if (typeof window === "undefined") return;
  try {
    if (token) {
      window.sessionStorage.setItem(ADMIN_TOKEN_KEY, token);
    } else {
      window.sessionStorage.removeItem(ADMIN_TOKEN_KEY);
    }
  } catch {
    // ignore storage restriction
  }
}

async function fetchWithRetry(
  url: string,
  init: RequestInit = {},
  retries = 2
): Promise<Response> {
  let lastError: unknown = null;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const res = await fetch(url, init);
      if (
        (res.status === 502 || res.status === 503 || res.status === 504) &&
        attempt < retries
      ) {
        await new Promise((r) => setTimeout(r, 900 * (attempt + 1)));
        continue;
      }
      return res;
    } catch (err) {
      lastError = err;
      if (attempt < retries) {
        await new Promise((r) => setTimeout(r, 900 * (attempt + 1)));
        continue;
      }
    }
  }
  throw lastError instanceof Error ? lastError : new Error("Request failed");
}

function adminFetch(url: string, init: RequestInit = {}): Promise<Response> {
  const token = getStoredAdminToken();
  const headers = new Headers(init.headers);
  if (token && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${token}`);
  }
  return fetchWithRetry(
    url,
    {
      ...init,
      headers,
      credentials: "include",
    },
    1
  );
}

export interface Member {
  id: string;
  name: string;
  image_url: string;
  year: 2 | 3 | 4;
  domain: string;
  description: string;
  batch: string;
  sort_order: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Alumni {
  id: string;
  section_id: string;
  name: string;
  batch: string;
  linkedin_url: string;
  image_url: string;
  description: string;
  created_at: string;
  updated_at: string;
}

export interface AlumniSection {
  id: string;
  name: string;
  sort_order: number;
  created_at: string;
  alumni: Alumni[];
}

export async function fetchPublicAlumni(): Promise<AlumniSection[]> {
  const res = await fetchWithRetry(`${API_BASE}/api/alumni`, {
    cache: "no-store",
  });
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, "Failed to load alumni"));
  }
  return res.json();
}

export async function fetchAdminAlumni(): Promise<AlumniSection[]> {
  const res = await adminFetch(`${API_BASE}/api/admin/alumni`, {
    cache: "no-store",
  });
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, "Failed to load alumni"));
  }
  return res.json();
}

export async function createAdminAlumniSection(
  name: string
): Promise<AlumniSection> {
  const formData = new FormData();
  formData.append("name", name);
  const res = await adminFetch(`${API_BASE}/api/admin/alumni/sections`, {
    method: "POST",
    body: formData,
  });
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, "Failed to create section"));
  }
  return res.json();
}

export async function createAdminAlumni(
  formData: FormData
): Promise<Alumni> {
  const res = await adminFetch(`${API_BASE}/api/admin/alumni`, {
    method: "POST",
    body: formData,
  });
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, "Failed to add alumni"));
  }
  return res.json();
}

export async function updateAdminAlumni(
  id: string,
  formData: FormData
): Promise<Alumni> {
  const res = await adminFetch(`${API_BASE}/api/admin/alumni/${id}`, {
    method: "PUT",
    body: formData,
  });
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, "Failed to update alumni"));
  }
  return res.json();
}

export async function deleteAdminAlumni(id: string): Promise<void> {
  const res = await adminFetch(`${API_BASE}/api/admin/alumni/${id}`, {
    method: "DELETE",
  });
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, "Failed to delete alumni"));
  }
}

export interface MemberStats {
  year_2: number;
  year_3: number;
  year_4: number;
  archived: number;
  total_active: number;
}

export interface MemberAdminListResponse {
  members: Member[];
  stats: MemberStats;
}

export interface AdminSession {
  authenticated: boolean;
  username: string;
  access_token?: string;
}

export interface CsvPreviewRow {
  row_number: number;
  name: string;
  year: number | null;
  domain: string;
  batch: string;
  description: string;
  valid: boolean;
  errors: string[];
}

export interface CsvPreviewResponse {
  total_rows: number;
  valid_count: number;
  invalid_count: number;
  rows: CsvPreviewRow[];
}

export interface AuditLogEntry {
  id: number;
  admin_username: string;
  action: string;
  target_type: string;
  target_id: string;
  details: string;
  created_at: string;
}

async function parseErrorMessage(res: Response, fallback: string): Promise<string> {
  try {
    const data = await res.json();
    if (typeof data?.detail === "string") return data.detail;
  } catch {
    // ignore non-JSON error
  }
  return fallback;
}

export async function fetchPublicMembers(
  year?: number | null,
  search?: string
): Promise<Member[]> {
  const params = new URLSearchParams();
  if (year) params.set("year", String(year));
  if (search && search.trim()) params.set("search", search.trim());
  const qs = params.toString();
  const res = await fetchWithRetry(
    `${API_BASE}/api/members${qs ? `?${qs}` : ""}`,
    {
      cache: "no-store",
    }
  );
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, "Failed to load members"));
  }
  return res.json();
}

export async function adminLogin(
  username: string,
  password: string
): Promise<AdminSession> {
  const res = await fetchWithRetry(`${API_BASE}/api/admin/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify({ username, password }),
  });
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, "Invalid credentials"));
  }
  const session: AdminSession = await res.json();
  if (session.access_token) {
    setStoredAdminToken(session.access_token);
  }
  return session;
}

export async function fetchAdminSession(): Promise<AdminSession | null> {
  const res = await adminFetch(`${API_BASE}/api/admin/auth/me`, {
    cache: "no-store",
  });
  if (res.status === 401) {
    setStoredAdminToken("");
    return null;
  }
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, "Session check failed"));
  }
  return res.json();
}

export async function adminLogout(): Promise<void> {
  try {
    await adminFetch(`${API_BASE}/api/admin/auth/logout`, {
      method: "POST",
    });
  } finally {
    setStoredAdminToken("");
  }
}

export async function fetchAdminMembers(params?: {
  year?: number | null;
  include_inactive?: boolean;
  search?: string;
}): Promise<MemberAdminListResponse> {
  const sp = new URLSearchParams();
  if (params?.year) sp.set("year", String(params.year));
  if (params?.include_inactive !== undefined) {
    sp.set("include_inactive", String(params.include_inactive));
  }
  if (params?.search && params.search.trim()) {
    sp.set("search", params.search.trim());
  }
  const qs = sp.toString();
  const res = await adminFetch(
    `${API_BASE}/api/admin/members${qs ? `?${qs}` : ""}`,
    {
      cache: "no-store",
    }
  );
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, "Failed to load members"));
  }
  return res.json();
}

export async function createAdminMember(formData: FormData): Promise<Member> {
  const res = await adminFetch(`${API_BASE}/api/admin/members`, {
    method: "POST",
    body: formData,
  });
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, "Failed to add member"));
  }
  return res.json();
}

export async function updateAdminMember(
  id: string,
  formData: FormData
): Promise<Member> {
  const res = await adminFetch(`${API_BASE}/api/admin/members/${id}`, {
    method: "PUT",
    body: formData,
  });
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, "Failed to update member"));
  }
  return res.json();
}

export async function deleteAdminMember(
  id: string,
  permanent = false
): Promise<void> {
  const res = await adminFetch(
    `${API_BASE}/api/admin/members/${id}?permanent=${permanent}`,
    {
      method: "DELETE",
    }
  );
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, "Failed to delete member"));
  }
}

export async function previewMembersCsv(
  file: File
): Promise<CsvPreviewResponse> {
  const fd = new FormData();
  fd.append("file", file);
  const res = await adminFetch(`${API_BASE}/api/admin/members/import/preview`, {
    method: "POST",
    body: fd,
  });
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, "Failed to preview CSV"));
  }
  return res.json();
}

export async function commitMembersCsv(
  rows: Array<{
    name: string;
    year: number;
    domain: string;
    batch: string;
    description: string;
  }>
): Promise<{ imported_count: number }> {
  const res = await adminFetch(`${API_BASE}/api/admin/members/import`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ rows }),
  });
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, "Failed to import CSV"));
  }
  return res.json();
}

export async function fetchAuditLogs(): Promise<AuditLogEntry[]> {
  const res = await adminFetch(`${API_BASE}/api/admin/audit-logs`, {
    cache: "no-store",
  });
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, "Failed to load audit logs"));
  }
  return res.json();
}

// =========================================================
// EVENTS TYPES & API FUNCTIONS
// =========================================================

export type EventStatus = "upcoming" | "completed" | "draft";

export interface EventItem {
  id: string;
  event_name: string;
  slug: string;
  description: string;
  image_url: string;
  event_link: string;
  registration_link: string;
  venue: string;
  event_date: string | null;
  category: string;
  status: EventStatus;
  is_featured: boolean;
  created_at: string;
  updated_at: string;
}

export interface EventStats {
  upcoming: number;
  completed: number;
  draft: number;
  featured: number;
  total: number;
}

export interface EventAdminListResponse {
  events: EventItem[];
  stats: EventStats;
}

export interface HallOfFameEntry {
  id: string;
  title: string;
  year: string;
  place: string;
  position: string;
  description: string;
  image_url: string;
  created_at: string;
  updated_at: string;
}

export async function fetchPublicHallOfFame(): Promise<HallOfFameEntry[]> {
  const res = await fetchWithRetry(`${API_BASE}/api/hall-of-fame`, {
    cache: "no-store",
  });
  if (!res.ok) {
    throw new Error(
      await parseErrorMessage(res, "Failed to load the Hall of Fame")
    );
  }
  return res.json();
}

export async function fetchAdminHallOfFame(): Promise<HallOfFameEntry[]> {
  const res = await adminFetch(`${API_BASE}/api/admin/hall-of-fame`, {
    cache: "no-store",
  });
  if (!res.ok) {
    throw new Error(
      await parseErrorMessage(res, "Failed to load Hall of Fame entries")
    );
  }
  return res.json();
}

export async function createAdminHallOfFameEntry(
  formData: FormData
): Promise<HallOfFameEntry> {
  const res = await adminFetch(`${API_BASE}/api/admin/hall-of-fame`, {
    method: "POST",
    body: formData,
  });
  if (!res.ok) {
    throw new Error(
      await parseErrorMessage(res, "Failed to create Hall of Fame entry")
    );
  }
  return res.json();
}

export async function updateAdminHallOfFameEntry(
  id: string,
  formData: FormData
): Promise<HallOfFameEntry> {
  const res = await adminFetch(`${API_BASE}/api/admin/hall-of-fame/${id}`, {
    method: "PUT",
    body: formData,
  });
  if (!res.ok) {
    throw new Error(
      await parseErrorMessage(res, "Failed to update Hall of Fame entry")
    );
  }
  return res.json();
}

export async function deleteAdminHallOfFameEntry(id: string): Promise<void> {
  const res = await adminFetch(`${API_BASE}/api/admin/hall-of-fame/${id}`, {
    method: "DELETE",
  });
  if (!res.ok) {
    throw new Error(
      await parseErrorMessage(res, "Failed to delete Hall of Fame entry")
    );
  }
}

export async function fetchPublicEvents(params?: {
  status?: string;
  category?: string;
  featured?: boolean;
  search?: string;
}): Promise<EventItem[]> {
  const sp = new URLSearchParams();
  if (params?.status) sp.set("status", params.status);
  if (params?.category) sp.set("category", params.category);
  if (params?.featured) sp.set("featured", "true");
  if (params?.search && params.search.trim()) {
    sp.set("search", params.search.trim());
  }
  const qs = sp.toString();
  const res = await fetchWithRetry(
    `${API_BASE}/api/events${qs ? `?${qs}` : ""}`,
    {
      cache: "no-store",
    }
  );
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, "Failed to load events"));
  }
  return res.json();
}

export async function fetchAdminEvents(params?: {
  status?: string;
  category?: string;
  search?: string;
}): Promise<EventAdminListResponse> {
  const sp = new URLSearchParams();
  if (params?.status) sp.set("status", params.status);
  if (params?.category) sp.set("category", params.category);
  if (params?.search && params.search.trim()) {
    sp.set("search", params.search.trim());
  }
  const qs = sp.toString();
  const res = await adminFetch(
    `${API_BASE}/api/admin/events${qs ? `?${qs}` : ""}`,
    {
      cache: "no-store",
    }
  );
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, "Failed to load events"));
  }
  return res.json();
}

export async function createAdminEvent(formData: FormData): Promise<EventItem> {
  const res = await adminFetch(`${API_BASE}/api/admin/events`, {
    method: "POST",
    body: formData,
  });
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, "Failed to create event"));
  }
  return res.json();
}

export async function updateAdminEvent(
  id: string,
  formData: FormData
): Promise<EventItem> {
  const res = await adminFetch(`${API_BASE}/api/admin/events/${id}`, {
    method: "PUT",
    body: formData,
  });
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, "Failed to update event"));
  }
  return res.json();
}

export async function deleteAdminEvent(id: string): Promise<void> {
  const res = await adminFetch(`${API_BASE}/api/admin/events/${id}`, {
    method: "DELETE",
  });
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, "Failed to delete event"));
  }
}

export type GalleryFrameStyle =
  | "none"
  | "baroque-gold"
  | "velvet-burgundy"
  | "midnight-botanical"
  | "vintage-polaroid"
  | "noir-gallery"
  | "arch-proscenium";

export type GalleryCollageLayout =
  | "none"
  | "single-spotlight"
  | "masonry-duo"
  | "polaroid-scatter"
  | "filmstrip-story"
  | "grand-triptych"
  | "mosaic-grid";

export interface GalleryPhoto {
  id: string;
  gallery_item_id: string;
  image_url: string;
  caption: string;
  sort_order: number;
  created_at: string;
}

export interface GalleryItem {
  id: string;
  title: string;
  performance_type: string;
  venue: string;
  year: string;
  description: string;
  frame_style: GalleryFrameStyle;
  collage_layout: GalleryCollageLayout;
  sort_order: number;
  created_at: string;
  updated_at: string;
  photos: GalleryPhoto[];
}

export async function fetchPublicGallery(params?: {
  year?: string;
  venue?: string;
  performance_type?: string;
  search?: string;
}): Promise<GalleryItem[]> {
  const sp = new URLSearchParams();
  if (params?.year && params.year.trim()) sp.set("year", params.year.trim());
  if (params?.venue && params.venue.trim()) sp.set("venue", params.venue.trim());
  if (params?.performance_type && params.performance_type.trim()) {
    sp.set("performance_type", params.performance_type.trim());
  }
  if (params?.search && params.search.trim()) {
    sp.set("search", params.search.trim());
  }
  const qs = sp.toString();
  const res = await fetchWithRetry(
    `${API_BASE}/api/gallery${qs ? `?${qs}` : ""}`,
    {
      cache: "no-store",
    }
  );
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, "Failed to load gallery"));
  }
  return res.json();
}

export async function fetchAdminGallery(): Promise<GalleryItem[]> {
  const res = await adminFetch(`${API_BASE}/api/admin/gallery`, {
    cache: "no-store",
  });
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res, "Failed to load gallery items"));
  }
  return res.json();
}

export async function createAdminGalleryItem(
  formData: FormData
): Promise<GalleryItem> {
  const res = await adminFetch(`${API_BASE}/api/admin/gallery`, {
    method: "POST",
    body: formData,
  });
  if (!res.ok) {
    throw new Error(
      await parseErrorMessage(res, "Failed to upload gallery item")
    );
  }
  return res.json();
}

export async function updateAdminGalleryItem(
  id: string,
  formData: FormData
): Promise<GalleryItem> {
  const res = await adminFetch(`${API_BASE}/api/admin/gallery/${id}`, {
    method: "PUT",
    body: formData,
  });
  if (!res.ok) {
    throw new Error(
      await parseErrorMessage(res, "Failed to update gallery item")
    );
  }
  return res.json();
}

export async function deleteAdminGalleryItem(id: string): Promise<void> {
  const res = await adminFetch(`${API_BASE}/api/admin/gallery/${id}`, {
    method: "DELETE",
  });
  if (!res.ok) {
    throw new Error(
      await parseErrorMessage(res, "Failed to delete gallery item")
    );
  }
}

export async function deleteAdminGalleryPhoto(
  itemId: string,
  photoId: string
): Promise<void> {
  const res = await adminFetch(
    `${API_BASE}/api/admin/gallery/${itemId}/photos/${photoId}`,
    {
      method: "DELETE",
    }
  );
  if (!res.ok) {
    throw new Error(
      await parseErrorMessage(res, "Failed to delete gallery photo")
    );
  }
}
