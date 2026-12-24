import { createServerFn } from "@tanstack/react-start";
import { getSql, type Sql } from "@/lib/db";
import { authMiddleware } from "@/lib/auth/middleware";

export type Limits = {
  workspaces: number;
  social_accounts: number;
  scheduled_posts_month: number;
  ai_generations_month: number;
  members: number;
  leads: number;
};

export type Plan = {
  id: string;
  name: string;
  priceMxn: number;
  description: string;
  limits: Limits;
  features: string[];
  active: boolean;
};

export type IntegrationStatus = {
  instagram: "not_configured" | "credentials_present";
  tiktok: "not_configured" | "credentials_present";
  canPublish: false;
  canSync: false;
  canReadInsights: false;
  missing: string[];
  note: string;
};

export type Usage = {
  accounts: number;
  postsThisMonth: number;
  aiThisMonth: number;
  members: number;
  leads: number;
  limits: Limits;
};

type Result<T> = { ok: true; data: T } | { ok: false; error: string; missing?: string[] };
type PlanRow = {
  id: string;
  name: string;
  price_mxn: number;
  description: string;
  limits_json: string;
  features_json: string;
  active: boolean;
};

const RANK: Record<string, number> = { viewer: 1, editor: 2, admin: 3, owner: 4 };
const AI_RULES =
  "Eres el estudio de Social Boost AI. Escribes en español de México, concreto y sin humo. No garantices viralidad. No propongas seguidores falsos, likes masivos, follow/unfollow ni nada que evada las normas de Instagram o TikTok.";

function nid() {
  return crypto.randomUUID();
}
function obj(data: unknown): Record<string, unknown> {
  if (!data || typeof data !== "object") return {};
  return data as Record<string, unknown>;
}
function text(value: unknown, max: number) {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, max);
}
function oneOf<T extends string>(value: unknown, allowed: readonly T[]): T | null {
  return typeof value === "string" && (allowed as readonly string[]).includes(value) ? (value as T) : null;
}
function intIn(value: unknown, min: number, max: number) {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isInteger(n) || n < min || n > max) return null;
  return n;
}
function parseLimits(raw: string): Limits {
  const fallback: Limits = {
    workspaces: 1,
    social_accounts: 2,
    scheduled_posts_month: 30,
    ai_generations_month: 40,
    members: 1,
    leads: 50,
  };
  try {
    const v = JSON.parse(raw) as Partial<Limits>;
    const n = (x: unknown, d: number) => {
      const num = typeof x === "number" ? x : Number(x);
      return Number.isFinite(num) && num >= 0 ? Math.floor(num) : d;
    };
    return {
      workspaces: n(v.workspaces, fallback.workspaces),
      social_accounts: n(v.social_accounts, fallback.social_accounts),
      scheduled_posts_month: n(v.scheduled_posts_month, fallback.scheduled_posts_month),
      ai_generations_month: n(v.ai_generations_month, fallback.ai_generations_month),
      members: n(v.members, fallback.members),
      leads: n(v.leads, fallback.leads),
    };
  } catch {
    return fallback;
  }
}
function parseFeatures(raw: string) {
  try {
    const v = JSON.parse(raw) as unknown;
    return Array.isArray(v) ? v.filter((item) => typeof item === "string").slice(0, 12) : [];
  } catch {
    return [];
  }
}
function slugify(name: string) {
  const base =
    name
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 40) || "espacio";
  return `${base}-${nid().slice(0, 6)}`;
}
function integrationStatus(): IntegrationStatus {
  const filled = (key: string) => Boolean(process.env[key]?.trim());
  const missing: string[] = [];
  if (!filled("META_APP_ID") || !filled("META_APP_SECRET") || !filled("META_REDIRECT_URI")) {
    missing.push("Credenciales de servidor de Meta (app id, secreto y URL de retorno)");
  }
  if (!filled("TIKTOK_CLIENT_KEY") || !filled("TIKTOK_CLIENT_SECRET") || !filled("TIKTOK_REDIRECT_URI")) {
    missing.push("Credenciales de servidor de TikTok (client key, secreto y URL de retorno)");
  }
  if (!filled("TOKEN_ENCRYPTION_KEY")) missing.push("Llave de cifrado para tokens (TOKEN_ENCRYPTION_KEY)");
  missing.push("Aprobación de Meta: Instagram Content Publishing, comentarios y mensajes");
  missing.push("Aprobación de TikTok: Login Kit y Content Posting API");
  return {
    instagram: filled("META_APP_ID") && filled("META_APP_SECRET") && filled("META_REDIRECT_URI") ? "credentials_present" : "not_configured",
    tiktok: filled("TIKTOK_CLIENT_KEY") && filled("TIKTOK_CLIENT_SECRET") && filled("TIKTOK_REDIRECT_URI") ? "credentials_present" : "not_configured",
    canPublish: false,
    canSync: false,
    canReadInsights: false,
    missing,
    note: "No hay OAuth completo ni almacén de tokens. Nada se marca como publicado o conectado.",
  };
}
async function count(sql: Sql, table: string, workspaceId: string, extra = "") {
  const rows = await sql.query<{ n: number }>(`select count(*) as n from ${table} where workspace_id = $1 ${extra}`, [workspaceId]);
  return rows[0]?.n ?? 0;
}
async function log(sql: Sql, workspaceId: string, userId: string, action: string, entity: string, entityId: string | null, detail: string) {
  await sql`insert into activity_log (id, workspace_id, actor_user_id, action, entity, entity_id, detail)
    values (${nid()}, ${workspaceId}, ${userId}, ${action}, ${entity}, ${entityId}, ${detail.slice(0, 500)})`;
}
async function notify(sql: Sql, workspaceId: string, userId: string, title: string, body: string, kind: string) {
  await sql`insert into notifications (id, workspace_id, user_id, title, body, kind)
    values (${nid()}, ${workspaceId}, ${userId}, ${title}, ${body}, ${kind})`;
}
async function gate(sql: Sql, userId: string, workspaceId: string, min: string) {
  const rows = await sql<{ role: string }>`select role from workspace_members where workspace_id = ${workspaceId} and user_id = ${userId}`;
  const role = rows[0]?.role ?? "";
  if ((RANK[role] ?? 0) < (RANK[min] ?? 99)) return { error: "No tienes permiso en este espacio." };
  return { error: "" };
}
async function limitsOf(sql: Sql, workspaceId: string) {
  const rows = await sql<{ limits_json: string }>`
    select p.limits_json from workspaces w join plans p on p.id = w.plan_id where w.id = ${workspaceId}
  `;
  return rows[0] ? parseLimits(rows[0].limits_json) : null;
}
async function mapPlans(sql: Sql, onlyActive: boolean): Promise<Plan[]> {
  const rows = onlyActive
    ? await sql<PlanRow>`select id, name, price_mxn, description, limits_json, features_json, active from plans where active = true order by price_mxn asc`
    : await sql<PlanRow>`select id, name, price_mxn, description, limits_json, features_json, active from plans order by price_mxn asc`;
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    priceMxn: row.price_mxn,
    description: row.description,
    limits: parseLimits(row.limits_json),
    features: parseFeatures(row.features_json),
    active: Boolean(row.active),
  }));
}
async function isAdmin(sql: Sql, userId: string) {
  const rows = await sql<{ user_id: string }>`select user_id from platform_admins where user_id = ${userId}`;
  return Boolean(rows[0]);
}
async function usageFor(sql: Sql, workspaceId: string, limits: Limits): Promise<Usage> {
  const [accounts, postsThisMonth, aiThisMonth, members, leads] = await Promise.all([
    count(sql, "social_accounts", workspaceId),
    count(sql, "posts", workspaceId, "and created_at >= date_trunc('month', now())"),
    count(sql, "ai_generations", workspaceId, "and created_at >= date_trunc('month', now())"),
    count(sql, "workspace_members", workspaceId),
    count(sql, "leads", workspaceId),
  ]);
  return { accounts, postsThisMonth, aiThisMonth, members, leads, limits };
}
async function askGrok(system: string, user: string): Promise<Result<string>> {
  const apiKey = process.env.XAI_API_KEY;
  if (!apiKey) return { ok: false, error: "La IA no está disponible en este entorno." };
  const res = await fetch("https://api.x.ai/v1/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({
      model: "grok-4.5",
      max_tokens: 700,
      temperature: 0.7,
      messages: [
        { role: "system", content: system },
        { role: "user", content: user.slice(0, 6000) },
      ],
    }),
  });
  if (!res.ok) return { ok: false, error: `La IA respondió con error ${res.status}. No se inventó un resultado.` };
  const body = (await res.json()) as { choices?: { message?: { content?: string } }[] };
  const answer = body.choices?.[0]?.message?.content?.trim() ?? "";
  if (!answer) return { ok: false, error: "La IA no devolvió texto." };
  return { ok: true, data: answer.slice(0, 8000) };
}
async function consumeAi(sql: Sql, workspaceId: string, userId: string, kind: string, prompt: string, output: string) {
  await sql`insert into ai_generations (id, workspace_id, user_id, kind, prompt, output)
    values (${nid()}, ${workspaceId}, ${userId}, ${kind}, ${prompt.slice(0, 4000)}, ${output})`;
}
async function aiRoom(sql: Sql, workspaceId: string) {
  const limits = await limitsOf(sql, workspaceId);
  if (!limits) return { ok: false as const, error: "Espacio no encontrado." };
  const used = await count(sql, "ai_generations", workspaceId, "and created_at >= date_trunc('month', now())");
  if (used >= limits.ai_generations_month) {
    return { ok: false as const, error: `Límite mensual de IA alcanzado (${limits.ai_generations_month}).` };
  }
  return { ok: true as const };
}
type WorkspaceCard = { id: string; name: string; slug: string; planId: string; planName: string; role: string };
async function listMemberships(sql: Sql, userId: string) {
  return sql<WorkspaceCard>`
    select w.id, w.name, w.slug, w.plan_id as "planId", p.name as "planName", m.role
    from workspace_members m
    join workspaces w on w.id = m.workspace_id
    join plans p on p.id = w.plan_id
    where m.user_id = ${userId}
    order by w.created_at asc
  `;
}
async function bootstrapWorkspace(sql: Sql, userId: string) {
  const id = nid();
  const won = await sql<{ user_id: string }>`
    insert into workspace_bootstraps (user_id, workspace_id) values (${userId}, ${id})
    on conflict (user_id) do nothing returning user_id
  `;
  if (!won[0]) return;
  const name = "Espacio principal";
  await sql`insert into workspaces (id, name, slug, owner_user_id, plan_id) values (${id}, ${name}, ${slugify(name)}, ${userId}, 'inicial')`;
  await sql`insert into workspace_members (workspace_id, user_id, role) values (${id}, ${userId}, 'owner')`;
  await log(sql, id, userId, "crear", "workspace", id, name);
}
async function acceptInvites(sql: Sql, userId: string) {
  const people = await sql<{ email: string }>`select "email" as email from "user" where "id" = ${userId}`;
  const email = people[0]?.email;
  if (!email) return;
  const invites = await sql<{ id: string; workspace_id: string; role: string }>`
    select id, workspace_id, role from workspace_invites where lower(email) = lower(${email})
  `;
  for (const invite of invites) {
    await sql`insert into workspace_members (workspace_id, user_id, role)
      values (${invite.workspace_id}, ${userId}, ${invite.role}) on conflict do nothing`;
    await sql`delete from workspace_invites where id = ${invite.id}`;
    await log(sql, invite.workspace_id, userId, "unirse", "member", userId, email);
  }
}
function ws(data: unknown) {
  return text(obj(data).workspaceId, 80);
}

export const listPublicPlans = createServerFn({ method: "GET" }).handler(async () => mapPlans(await getSql(), true));

export const ensureSession = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => input)
  .handler(async ({ context, data }) => {
    const sql = await getSql();
    await acceptInvites(sql, context.userId);
    let workspaces = await listMemberships(sql, context.userId);
    if (workspaces.length === 0) {
      await bootstrapWorkspace(sql, context.userId);
      workspaces = await listMemberships(sql, context.userId);
      if (workspaces.length === 0) {
        await new Promise((resolve) => setTimeout(resolve, 200));
        workspaces = await listMemberships(sql, context.userId);
      }
    }
    const preferred = text(obj(data).workspaceId, 80);
    const current = workspaces.find((item) => item.id === preferred) ?? workspaces[0];
    if (!current) return { ok: false as const, error: "No se pudo abrir un espacio." };
    const limits = await limitsOf(sql, current.id);
    if (!limits) return { ok: false as const, error: "El plan del espacio no existe." };
    const unreadRows = await sql<{ n: number }>`
      select count(*) as n from notifications where workspace_id = ${current.id} and user_id = ${context.userId} and read_at is null
    `;
    return {
      ok: true as const,
      data: {
        workspaces,
        currentId: current.id,
        plans: await mapPlans(sql, false),
        integration: integrationStatus(),
        isPlatformAdmin: await isAdmin(sql, context.userId),
        usage: await usageFor(sql, current.id, limits),
        unread: unreadRows[0]?.n ?? 0,
      },
    };
  });

export const createWorkspace = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => input)
  .handler(async ({ context, data }) => {
    const name = text(obj(data).name, 80);
    if (name.length < 2) return { ok: false as const, error: "Ponle un nombre de al menos 2 caracteres." };
    const sql = await getSql();
    const owned = await sql<{ limits_json: string }>`
      select p.limits_json from workspaces w join plans p on p.id = w.plan_id where w.owner_user_id = ${context.userId}
    `;
    let cap = 1;
    for (const row of owned) cap = Math.max(cap, parseLimits(row.limits_json).workspaces);
    if (owned.length >= cap) return { ok: false as const, error: `Tu plan actual permite ${cap} espacio(s) como propietario.` };
    const id = nid();
    await sql`insert into workspaces (id, name, slug, owner_user_id, plan_id) values (${id}, ${name}, ${slugify(name)}, ${context.userId}, 'inicial')`;
    await sql`insert into workspace_members (workspace_id, user_id, role) values (${id}, ${context.userId}, 'owner')`;
    await log(sql, id, context.userId, "crear", "workspace", id, name);
    return { ok: true as const, data: { id } };
  });

export const getDashboard = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => input)
  .handler(async ({ context, data }) => {
    const workspaceId = ws(data);
    const sql = await getSql();
    const access = await gate(sql, context.userId, workspaceId, "viewer");
    if (access.error) return { ok: false as const, error: access.error };
    const series = await sql<{ day: string; total: number }>`
      select to_char(created_at, 'YYYY-MM-DD') as day, count(*) as total from posts
      where workspace_id = ${workspaceId} and created_at >= now() - interval '14 days' group by 1 order by 1
    `;
    const upcoming = await sql<{ id: string; title: string; platform: string; status: string; scheduled_at: string | null }>`
      select id, title, platform, status, to_char(scheduled_at, 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as scheduled_at
      from posts where workspace_id = ${workspaceId} and status = 'scheduled' and scheduled_at is not null
      order by scheduled_at asc limit 6
    `;
    return {
      ok: true as const,
      data: {
        series,
        upcoming: upcoming.map((row) => ({ ...row, scheduledAt: row.scheduled_at })),
        openComments: await count(sql, "comments", workspaceId, "and status = 'open'"),
        pipeline: await sql<{ stage: string; total: number }>`select stage, count(*) as total from leads where workspace_id = ${workspaceId} group by stage`,
      },
    };
  });

async function guard(userId: string, workspaceId: string, min: string) {
  const sql = await getSql();
  const access = await gate(sql, userId, workspaceId, min);
  return { sql, error: access.error };
}

export const listAccounts = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => input)
  .handler(async ({ context, data }) => {
    const workspaceId = ws(data);
    const { sql, error } = await guard(context.userId, workspaceId, "viewer");
    if (error) return { ok: false as const, error };
    const rows = await sql<{ id: string; platform: string; handle: string; display_name: string; status: string }>`
      select id, platform, handle, display_name, status from social_accounts where workspace_id = ${workspaceId} order by created_at desc
    `;
    return { ok: true as const, data: rows };
  });

export const addAccount = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => input)
  .handler(async ({ context, data }) => {
    const input = obj(data);
    const workspaceId = text(input.workspaceId, 80);
    const platform = oneOf(input.platform, ["instagram", "tiktok"] as const);
    const handle = text(input.handle, 40).replace(/^@/, "").toLowerCase();
    const displayName = text(input.displayName, 80) || handle;
    if (!platform || !/^[a-z0-9._]{2,40}$/.test(handle)) return { ok: false as const, error: "Indica plataforma y un usuario válido, sin @." };
    const { sql, error } = await guard(context.userId, workspaceId, "admin");
    if (error) return { ok: false as const, error };
    const limits = await limitsOf(sql, workspaceId);
    if (!limits) return { ok: false as const, error: "Espacio no encontrado." };
    if ((await count(sql, "social_accounts", workspaceId)) >= limits.social_accounts) {
      return { ok: false as const, error: `Este plan permite ${limits.social_accounts} cuentas.` };
    }
    const dup = await sql<{ id: string }>`select id from social_accounts where workspace_id = ${workspaceId} and platform = ${platform} and handle = ${handle}`;
    if (dup[0]) return { ok: false as const, error: "Esa cuenta ya está en el espacio." };
    const id = nid();
    await sql`insert into social_accounts (id, workspace_id, platform, handle, display_name, status, created_by)
      values (${id}, ${workspaceId}, ${platform}, ${handle}, ${displayName}, 'pending_oauth', ${context.userId})`;
    await log(sql, workspaceId, context.userId, "registrar", "account", id, `${platform}:${handle}`);
    return { ok: true as const, data: { id, status: "pending_oauth" as const } };
  });

export const removeAccount = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => input)
  .handler(async ({ context, data }) => {
    const input = obj(data);
    const workspaceId = text(input.workspaceId, 80);
    const id = text(input.id, 80);
    const { sql, error } = await guard(context.userId, workspaceId, "admin");
    if (error) return { ok: false as const, error };
    await sql`delete from social_accounts where id = ${id} and workspace_id = ${workspaceId}`;
    await log(sql, workspaceId, context.userId, "quitar", "account", id, "");
    return { ok: true as const, data: { id } };
  });

export const attemptConnect = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => input)
  .handler(async ({ context, data }) => {
    const workspaceId = ws(data);
    const { sql, error } = await guard(context.userId, workspaceId, "admin");
    if (error) return { ok: false as const, error };
    const status = integrationStatus();
    await log(sql, workspaceId, context.userId, "oauth_bloqueado", "integration", null, status.note);
    await notify(sql, workspaceId, context.userId, "Conexión no iniciada", "OAuth oficial sigue pendiente. Ninguna cuenta quedó marcada como conectada.", "integration");
    return { ok: false as const, error: status.note, missing: status.missing };
  });

export const listPosts = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => input)
  .handler(async ({ context, data }) => {
    const workspaceId = ws(data);
    const { sql, error } = await guard(context.userId, workspaceId, "viewer");
    if (error) return { ok: false as const, error };
    const rows = await sql<{
      id: string;
      title: string;
      caption: string;
      hashtags: string;
      script: string;
      platform: string;
      status: string;
      scheduled_at: string | null;
      failure_reason: string | null;
      social_account_id: string | null;
    }>`
      select id, title, caption, hashtags, script, platform, status,
        to_char(scheduled_at, 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as scheduled_at,
        failure_reason, social_account_id
      from posts where workspace_id = ${workspaceId} order by coalesce(scheduled_at, created_at) desc
    `;
    return { ok: true as const, data: rows };
  });

export const savePost = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => input)
  .handler(async ({ context, data }) => {
    const input = obj(data);
    const workspaceId = text(input.workspaceId, 80);
    const id = text(input.id, 80);
    const title = text(input.title, 140);
    const caption = text(input.caption, 2200);
    const hashtags = text(input.hashtags, 500);
    const script = text(input.script, 8000);
    const platform = oneOf(input.platform, ["instagram", "tiktok", "both"] as const);
    const accountId = text(input.socialAccountId, 80) || null;
    if (!title || !platform) return { ok: false as const, error: "Título y plataforma son obligatorios." };
    let scheduled: string | null = null;
    if (input.scheduledAt) {
      const parsed = new Date(String(input.scheduledAt));
      if (Number.isNaN(parsed.getTime())) return { ok: false as const, error: "La fecha no es válida." };
      scheduled = parsed.toISOString();
    }
    const status = scheduled ? "scheduled" : "draft";
    const { sql, error } = await guard(context.userId, workspaceId, "editor");
    if (error) return { ok: false as const, error };
    if (accountId) {
      const owned = await sql<{ id: string }>`select id from social_accounts where id = ${accountId} and workspace_id = ${workspaceId}`;
      if (!owned[0]) return { ok: false as const, error: "La cuenta no pertenece a este espacio." };
    }
    if (id) {
      const updated = await sql<{ id: string }>`
        update posts set title = ${title}, caption = ${caption}, hashtags = ${hashtags}, script = ${script},
          platform = ${platform}, social_account_id = ${accountId}, status = ${status}, scheduled_at = ${scheduled},
          failure_reason = null, updated_at = now()
        where id = ${id} and workspace_id = ${workspaceId} returning id
      `;
      if (!updated[0]) return { ok: false as const, error: "No se encontró la pieza." };
      await log(sql, workspaceId, context.userId, "editar", "post", id, title);
      return { ok: true as const, data: { id } };
    }
    const limits = await limitsOf(sql, workspaceId);
    if (!limits) return { ok: false as const, error: "Espacio no encontrado." };
    if ((await count(sql, "posts", workspaceId, "and created_at >= date_trunc('month', now())")) >= limits.scheduled_posts_month) {
      return { ok: false as const, error: `Límite mensual de piezas: ${limits.scheduled_posts_month}.` };
    }
    const postId = nid();
    await sql`insert into posts (id, workspace_id, social_account_id, platform, title, caption, hashtags, script, status, scheduled_at, created_by)
      values (${postId}, ${workspaceId}, ${accountId}, ${platform}, ${title}, ${caption}, ${hashtags}, ${script}, ${status}, ${scheduled}, ${context.userId})`;
    await log(sql, workspaceId, context.userId, "crear", "post", postId, title);
    return { ok: true as const, data: { id: postId } };
  });

export const cancelPost = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => input)
  .handler(async ({ context, data }) => {
    const input = obj(data);
    const workspaceId = text(input.workspaceId, 80);
    const id = text(input.id, 80);
    const { sql, error } = await guard(context.userId, workspaceId, "editor");
    if (error) return { ok: false as const, error };
    await sql`update posts set status = 'cancelled', updated_at = now() where id = ${id} and workspace_id = ${workspaceId}`;
    await log(sql, workspaceId, context.userId, "cancelar", "post", id, "");
    return { ok: true as const, data: { id } };
  });

export const attemptPublish = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => input)
  .handler(async ({ context, data }) => {
    const input = obj(data);
    const workspaceId = text(input.workspaceId, 80);
    const id = text(input.id, 80);
    const { sql, error } = await guard(context.userId, workspaceId, "editor");
    if (error) return { ok: false as const, error };
    const status = integrationStatus();
    const reason = `Publicación bloqueada. ${status.note}`;
    const updated = await sql<{ id: string }>`
      update posts set status = 'blocked', failure_reason = ${reason}, updated_at = now()
      where id = ${id} and workspace_id = ${workspaceId} and status in ('draft', 'scheduled', 'blocked') returning id
    `;
    if (!updated[0]) return { ok: false as const, error: "Esa pieza no se puede intentar publicar." };
    await log(sql, workspaceId, context.userId, "publicar_bloqueado", "post", id, reason);
    return { ok: false as const, error: reason, missing: status.missing };
  });

export const listComments = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => input)
  .handler(async ({ context, data }) => {
    const workspaceId = ws(data);
    const { sql, error } = await guard(context.userId, workspaceId, "viewer");
    if (error) return { ok: false as const, error };
    return {
      ok: true as const,
      data: await sql<{
        id: string;
        author_handle: string;
        body: string;
        status: string;
        suggested_reply: string | null;
        reply_text: string | null;
        source: string;
        created_at: string;
      }>`select id, author_handle, body, status, suggested_reply, reply_text, source,
        to_char(created_at, 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as created_at
        from comments where workspace_id = ${workspaceId} order by created_at desc`,
    };
  });

export const addComment = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => input)
  .handler(async ({ context, data }) => {
    const input = obj(data);
    const workspaceId = text(input.workspaceId, 80);
    const author = text(input.author, 40).replace(/^@/, "");
    const body = text(input.body, 2000);
    if (!author || !body) return { ok: false as const, error: "Autor y comentario son obligatorios." };
    const { sql, error } = await guard(context.userId, workspaceId, "editor");
    if (error) return { ok: false as const, error };
    const id = nid();
    await sql`insert into comments (id, workspace_id, author_handle, body, source, created_by)
      values (${id}, ${workspaceId}, ${author}, ${body}, 'manual', ${context.userId})`;
    await log(sql, workspaceId, context.userId, "registrar", "comment", id, author);
    return { ok: true as const, data: { id } };
  });

export const suggestReply = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => input)
  .handler(async ({ context, data }) => {
    const input = obj(data);
    const workspaceId = text(input.workspaceId, 80);
    const id = text(input.id, 80);
    const { sql, error } = await guard(context.userId, workspaceId, "editor");
    if (error) return { ok: false as const, error };
    const room = await aiRoom(sql, workspaceId);
    if (!room.ok) return room;
    const rows = await sql<{ body: string; author_handle: string }>`select body, author_handle from comments where id = ${id} and workspace_id = ${workspaceId}`;
    if (!rows[0]) return { ok: false as const, error: "Comentario no encontrado." };
    const answer = await askGrok(`${AI_RULES} Redacta una respuesta comercial breve. No digas que ya la enviaste.`, `Comentario de @${rows[0].author_handle}: ${rows[0].body}`);
    if (!answer.ok) return answer;
    await sql`update comments set suggested_reply = ${answer.data} where id = ${id} and workspace_id = ${workspaceId}`;
    await consumeAi(sql, workspaceId, context.userId, "reply", rows[0].body, answer.data);
    return { ok: true as const, data: { text: answer.data } };
  });

export const saveReply = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => input)
  .handler(async ({ context, data }) => {
    const input = obj(data);
    const workspaceId = text(input.workspaceId, 80);
    const id = text(input.id, 80);
    const reply = text(input.reply, 2000);
    if (!reply) return { ok: false as const, error: "Escribe la respuesta a guardar." };
    const { sql, error } = await guard(context.userId, workspaceId, "editor");
    if (error) return { ok: false as const, error };
    const updated = await sql<{ id: string }>`update comments set reply_text = ${reply}, status = 'replied' where id = ${id} and workspace_id = ${workspaceId} returning id`;
    if (!updated[0]) return { ok: false as const, error: "Comentario no encontrado." };
    await log(sql, workspaceId, context.userId, "guardar_respuesta", "comment", id, "Guardada aquí. No enviada a la red.");
    return { ok: true as const, data: { id, notice: "Respuesta guardada en Social Boost. No se envió a Instagram ni a TikTok." } };
  });

export const listMessages = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => input)
  .handler(async ({ context, data }) => {
    const workspaceId = ws(data);
    const { sql, error } = await guard(context.userId, workspaceId, "viewer");
    if (error) return { ok: false as const, error };
    return {
      ok: true as const,
      data: await sql<{
        id: string;
        platform: string;
        counterpart: string;
        body: string;
        direction: string;
        source: string;
        created_at: string;
      }>`select id, platform, counterpart, body, direction, source,
        to_char(created_at, 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as created_at
        from messages where workspace_id = ${workspaceId} order by created_at desc`,
    };
  });

export const addMessage = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => input)
  .handler(async ({ context, data }) => {
    const input = obj(data);
    const workspaceId = text(input.workspaceId, 80);
    const platform = oneOf(input.platform, ["instagram", "tiktok"] as const);
    const direction = oneOf(input.direction, ["in", "out"] as const);
    const counterpart = text(input.counterpart, 80);
    const body = text(input.body, 2000);
    if (!platform || !direction || !counterpart || !body) return { ok: false as const, error: "Completa plataforma, dirección, contacto y mensaje." };
    const { sql, error } = await guard(context.userId, workspaceId, "editor");
    if (error) return { ok: false as const, error };
    const id = nid();
    await sql`insert into messages (id, workspace_id, platform, counterpart, body, direction, source, created_by)
      values (${id}, ${workspaceId}, ${platform}, ${counterpart}, ${body}, ${direction}, 'manual', ${context.userId})`;
    await log(sql, workspaceId, context.userId, "registrar", "message", id, "Registro manual");
    return { ok: true as const, data: { id } };
  });

export const listLeads = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => input)
  .handler(async ({ context, data }) => {
    const workspaceId = ws(data);
    const { sql, error } = await guard(context.userId, workspaceId, "viewer");
    if (error) return { ok: false as const, error };
    return {
      ok: true as const,
      data: await sql<{
        id: string;
        name: string;
        handle: string;
        platform: string;
        stage: string;
        notes: string;
        value_mxn: number;
        created_at: string;
      }>`select id, name, handle, platform, stage, notes, value_mxn,
        to_char(created_at, 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as created_at
        from leads where workspace_id = ${workspaceId} order by created_at desc`,
    };
  });

export const saveLead = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => input)
  .handler(async ({ context, data }) => {
    const input = obj(data);
    const workspaceId = text(input.workspaceId, 80);
    const id = text(input.id, 80);
    const name = text(input.name, 80);
    const handle = text(input.handle, 40);
    const platform = oneOf(input.platform, ["instagram", "tiktok", "otro"] as const);
    const stage = oneOf(input.stage, ["nuevo", "contacto", "propuesta", "ganado", "perdido"] as const);
    const notes = text(input.notes, 2000);
    const value = intIn(input.valueMxn ?? 0, 0, 100000000);
    if (!name || !platform || !stage || value == null) return { ok: false as const, error: "Revisa nombre, plataforma, etapa y valor." };
    const { sql, error } = await guard(context.userId, workspaceId, "editor");
    if (error) return { ok: false as const, error };
    if (id) {
      const updated = await sql<{ id: string }>`
        update leads set name = ${name}, handle = ${handle}, platform = ${platform}, stage = ${stage}, notes = ${notes}, value_mxn = ${value}
        where id = ${id} and workspace_id = ${workspaceId} returning id
      `;
      if (!updated[0]) return { ok: false as const, error: "Prospecto no encontrado." };
      return { ok: true as const, data: { id } };
    }
    const limits = await limitsOf(sql, workspaceId);
    if (!limits) return { ok: false as const, error: "Espacio no encontrado." };
    if ((await count(sql, "leads", workspaceId)) >= limits.leads) return { ok: false as const, error: `Límite de prospectos: ${limits.leads}.` };
    const leadId = nid();
    await sql`insert into leads (id, workspace_id, name, handle, platform, stage, notes, value_mxn, created_by)
      values (${leadId}, ${workspaceId}, ${name}, ${handle}, ${platform}, ${stage}, ${notes}, ${value}, ${context.userId})`;
    await notify(sql, workspaceId, context.userId, "Prospecto nuevo", name, "lead");
    await log(sql, workspaceId, context.userId, "crear", "lead", leadId, name);
    return { ok: true as const, data: { id: leadId } };
  });

export const deleteLead = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => input)
  .handler(async ({ context, data }) => {
    const input = obj(data);
    const workspaceId = text(input.workspaceId, 80);
    const id = text(input.id, 80);
    const { sql, error } = await guard(context.userId, workspaceId, "editor");
    if (error) return { ok: false as const, error };
    await sql`delete from leads where id = ${id} and workspace_id = ${workspaceId}`;
    return { ok: true as const, data: { id } };
  });

export const listTeam = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => input)
  .handler(async ({ context, data }) => {
    const workspaceId = ws(data);
    const { sql, error } = await guard(context.userId, workspaceId, "viewer");
    if (error) return { ok: false as const, error };
    const members = await sql<{ user_id: string; role: string; email: string | null }>`
      select m.user_id, m.role, u."email" as email from workspace_members m
      left join "user" u on u."id" = m.user_id where m.workspace_id = ${workspaceId} order by m.created_at asc
    `;
    const invites = await sql<{ id: string; email: string; role: string; created_at: string }>`select id, email, role, to_char(created_at, 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as created_at
      from workspace_invites where workspace_id = ${workspaceId} order by created_at desc`;
    return { ok: true as const, data: { members, invites } };
  });

export const inviteMember = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => input)
  .handler(async ({ context, data }) => {
    const input = obj(data);
    const workspaceId = text(input.workspaceId, 80);
    const email = text(input.email, 160).toLowerCase();
    const role = oneOf(input.role, ["admin", "editor", "viewer"] as const);
    if (!role || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false as const, error: "Correo o rol inválido." };
    const { sql, error } = await guard(context.userId, workspaceId, "admin");
    if (error) return { ok: false as const, error };
    const limits = await limitsOf(sql, workspaceId);
    if (!limits) return { ok: false as const, error: "Espacio no encontrado." };
    const used = (await count(sql, "workspace_members", workspaceId)) + (await count(sql, "workspace_invites", workspaceId));
    if (used >= limits.members) return { ok: false as const, error: `Este plan permite ${limits.members} miembro(s), invitaciones incluidas.` };
    const id = nid();
    await sql`insert into workspace_invites (id, workspace_id, email, role, invited_by)
      values (${id}, ${workspaceId}, ${email}, ${role}, ${context.userId})
      on conflict (workspace_id, email) do update set role = ${role}`;
    await notify(sql, workspaceId, context.userId, "Invitación registrada", `${email} entra al iniciar sesión con ese correo. El envío de email no está conectado.`, "team");
    await log(sql, workspaceId, context.userId, "invitar", "invite", id, email);
    return { ok: true as const, data: { id, notice: "Invitación guardada. No se envió correo: la persona entra con ese email." } };
  });

export const removeInvite = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => input)
  .handler(async ({ context, data }) => {
    const input = obj(data);
    const workspaceId = text(input.workspaceId, 80);
    const id = text(input.id, 80);
    const { sql, error } = await guard(context.userId, workspaceId, "admin");
    if (error) return { ok: false as const, error };
    await sql`delete from workspace_invites where id = ${id} and workspace_id = ${workspaceId}`;
    return { ok: true as const, data: { id } };
  });

export const listNotifications = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => input)
  .handler(async ({ context, data }) => {
    const workspaceId = ws(data);
    const { sql, error } = await guard(context.userId, workspaceId, "viewer");
    if (error) return { ok: false as const, error };
    return {
      ok: true as const,
      data: await sql<{ id: string; title: string; body: string; kind: string; read_at: string | null; created_at: string }>`select id, title, body, kind, to_char(read_at, 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as read_at,
        to_char(created_at, 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as created_at
        from notifications where workspace_id = ${workspaceId} and user_id = ${context.userId}
        order by created_at desc limit 50`,
    };
  });

export const markNotificationsRead = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => input)
  .handler(async ({ context, data }) => {
    const input = obj(data);
    const workspaceId = text(input.workspaceId, 80);
    const id = text(input.id, 80);
    const { sql, error } = await guard(context.userId, workspaceId, "viewer");
    if (error) return { ok: false as const, error };
    if (id) {
      await sql`update notifications set read_at = now() where id = ${id} and workspace_id = ${workspaceId} and user_id = ${context.userId}`;
    } else {
      await sql`update notifications set read_at = now() where workspace_id = ${workspaceId} and user_id = ${context.userId} and read_at is null`;
    }
    return { ok: true as const, data: { id: id || "all" } };
  });

export const listActivity = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => input)
  .handler(async ({ context, data }) => {
    const workspaceId = ws(data);
    const { sql, error } = await guard(context.userId, workspaceId, "viewer");
    if (error) return { ok: false as const, error };
    return {
      ok: true as const,
      data: await sql<{ id: string; action: string; entity: string; entity_id: string | null; detail: string; created_at: string }>`select id, action, entity, entity_id, detail, to_char(created_at, 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as created_at
        from activity_log where workspace_id = ${workspaceId} order by created_at desc limit 60`,
    };
  });

export const generateContent = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => input)
  .handler(async ({ context, data }) => {
    const input = obj(data);
    const workspaceId = text(input.workspaceId, 80);
    const kind = oneOf(input.kind, ["viral", "hashtags", "script"] as const);
    const brief = text(input.brief, 2000);
    if (!kind || brief.length < 8) return { ok: false as const, error: "Describe la pieza en al menos 8 caracteres." };
    const { sql, error } = await guard(context.userId, workspaceId, "editor");
    if (error) return { ok: false as const, error };
    const room = await aiRoom(sql, workspaceId);
    if (!room.ok) return room;
    const task =
      kind === "viral"
        ? "Propón 3 ángulos de contenido orgánico y un caption para cada uno."
        : kind === "hashtags"
          ? "Devuelve 12 hashtags de nicho y alcance medio. Sin spam."
          : "Escribe un guion de 20 a 35 segundos: gancho, desarrollo, cierre y texto en pantalla.";
    const answer = await askGrok(AI_RULES, `${task}\n\nBrief: ${brief}`);
    if (!answer.ok) return answer;
    await consumeAi(sql, workspaceId, context.userId, kind, brief, answer.data);
    await log(sql, workspaceId, context.userId, "generar", "ai", null, kind);
    return { ok: true as const, data: { text: answer.data } };
  });

export const listGenerations = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => input)
  .handler(async ({ context, data }) => {
    const workspaceId = ws(data);
    const { sql, error } = await guard(context.userId, workspaceId, "viewer");
    if (error) return { ok: false as const, error };
    return {
      ok: true as const,
      data: await sql<{ id: string; kind: string; prompt: string; output: string; created_at: string }>`select id, kind, prompt, output, to_char(created_at, 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as created_at
        from ai_generations where workspace_id = ${workspaceId} order by created_at desc limit 12`,
    };
  });

export const listMetrics = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => input)
  .handler(async ({ context, data }) => {
    const workspaceId = ws(data);
    const { sql, error } = await guard(context.userId, workspaceId, "viewer");
    if (error) return { ok: false as const, error };
    return {
      ok: true as const,
      data: await sql<{
        id: string;
        captured_on: string;
        followers: number;
        note: string;
        source: string;
        social_account_id: string | null;
      }>`select id, captured_on::text as captured_on, followers, note, source, social_account_id
        from metric_snapshots where workspace_id = ${workspaceId} order by captured_on asc`,
    };
  });

export const addManualMetric = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => input)
  .handler(async ({ context, data }) => {
    const input = obj(data);
    const workspaceId = text(input.workspaceId, 80);
    const captured = text(input.capturedOn, 10);
    const followers = intIn(input.followers, 0, 1000000000);
    const note = text(input.note, 300);
    const accountId = text(input.socialAccountId, 80) || null;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(captured) || followers == null) return { ok: false as const, error: "Usa una fecha AAAA-MM-DD y un número de seguidores." };
    const { sql, error } = await guard(context.userId, workspaceId, "editor");
    if (error) return { ok: false as const, error };
    if (accountId) {
      const owned = await sql<{ id: string }>`select id from social_accounts where id = ${accountId} and workspace_id = ${workspaceId}`;
      if (!owned[0]) return { ok: false as const, error: "La cuenta no pertenece a este espacio." };
    }
    const id = nid();
    await sql`insert into metric_snapshots (id, workspace_id, social_account_id, captured_on, followers, note, source, created_by)
      values (${id}, ${workspaceId}, ${accountId}, ${captured}, ${followers}, ${note}, 'manual', ${context.userId})`;
    await log(sql, workspaceId, context.userId, "capturar", "metric", id, "manual");
    return { ok: true as const, data: { id, source: "manual" as const } };
  });

export const growthAdvice = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => input)
  .handler(async ({ context, data }) => {
    const workspaceId = ws(data);
    const { sql, error } = await guard(context.userId, workspaceId, "editor");
    if (error) return { ok: false as const, error };
    const room = await aiRoom(sql, workspaceId);
    if (!room.ok) return room;
    const posts = await sql<{ title: string; status: string }>`select title, status from posts where workspace_id = ${workspaceId} order by created_at desc limit 8`;
    const metrics = await sql<{ captured_on: string; followers: number }>`
      select captured_on::text as captured_on, followers from metric_snapshots where workspace_id = ${workspaceId} order by captured_on desc limit 5
    `;
    const inventory = JSON.stringify({ posts, manualFollowerCaptures: metrics, integration: integrationStatus().note });
    const answer = await askGrok(`${AI_RULES} No inventes seguidores, alcance ni engagement. Si no hay métricas de API, dilo.`, inventory);
    if (!answer.ok) return answer;
    await consumeAi(sql, workspaceId, context.userId, "growth", inventory, answer.data);
    return { ok: true as const, data: { text: answer.data } };
  });

export const requestPlan = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => input)
  .handler(async ({ context, data }) => {
    const input = obj(data);
    const workspaceId = text(input.workspaceId, 80);
    const planId = oneOf(input.planId, ["inicial", "pro", "agencia"] as const);
    if (!planId) return { ok: false as const, error: "Plan desconocido." };
    const { sql, error } = await guard(context.userId, workspaceId, "owner");
    if (error) return { ok: false as const, error };
    const id = nid();
    await sql`insert into subscriptions (id, workspace_id, plan_id, status, note, created_by)
      values (${id}, ${workspaceId}, ${planId}, 'solicitud', 'Sin pasarela de pago', ${context.userId})`;
    await notify(sql, workspaceId, context.userId, "Solicitud de plan", `Quedó registrada la solicitud de ${planId}. No es un pago ni un cambio de plan.`, "billing");
    await log(sql, workspaceId, context.userId, "solicitar_plan", "subscription", id, planId);
    return { ok: true as const, data: { id, notice: "Solicitud registrada. El plan no cambió y no se cobró nada." } };
  });

export const claimPlatformAdmin = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const sql = await getSql();
    const existing = await sql<{ n: number }>`select count(*) as n from platform_admins`;
    if ((existing[0]?.n ?? 0) > 0) return { ok: false as const, error: "Ya hay un administrador de plataforma." };
    await sql`insert into platform_admins (user_id) values (${context.userId})`;
    return { ok: true as const, data: { userId: context.userId } };
  });

export const updatePlanDefinition = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => input)
  .handler(async ({ context, data }) => {
    const input = obj(data);
    const planId = oneOf(input.planId, ["inicial", "pro", "agencia"] as const);
    const price = intIn(input.priceMxn, 0, 100000);
    const description = text(input.description, 400);
    const active = Boolean(input.active);
    const limitsRaw = obj(input.limits);
    const features = text(input.featuresText, 1200).split("\n").map((line) => line.trim()).filter(Boolean).slice(0, 12);
    if (!planId || price == null || !description || features.length === 0) return { ok: false as const, error: "Completa precio, descripción y al menos una función." };
    const limits: Limits = {
      workspaces: intIn(limitsRaw.workspaces, 1, 500) ?? -1,
      social_accounts: intIn(limitsRaw.social_accounts, 1, 500) ?? -1,
      scheduled_posts_month: intIn(limitsRaw.scheduled_posts_month, 1, 100000) ?? -1,
      ai_generations_month: intIn(limitsRaw.ai_generations_month, 0, 100000) ?? -1,
      members: intIn(limitsRaw.members, 1, 500) ?? -1,
      leads: intIn(limitsRaw.leads, 0, 100000) ?? -1,
    };
    if (Object.values(limits).some((value) => value < 0)) return { ok: false as const, error: "Hay un límite fuera de rango." };
    const sql = await getSql();
    if (!(await isAdmin(sql, context.userId))) return { ok: false as const, error: "Solo un administrador de plataforma puede editar planes." };
    await sql`update plans set price_mxn = ${price}, description = ${description}, active = ${active},
      limits_json = ${JSON.stringify(limits)}, features_json = ${JSON.stringify(features)}, updated_at = now() where id = ${planId}`;
    await sql`insert into plan_changes (id, actor_user_id, plan_id, detail) values (${nid()}, ${context.userId}, ${planId}, ${`precio ${price}`})`;
    return { ok: true as const, data: { planId } };
  });

export const assignPlan = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => input)
  .handler(async ({ context, data }) => {
    const input = obj(data);
    const workspaceId = text(input.workspaceId, 80);
    const planId = oneOf(input.planId, ["inicial", "pro", "agencia"] as const);
    if (!planId) return { ok: false as const, error: "Plan desconocido." };
    const sql = await getSql();
    if (!(await isAdmin(sql, context.userId))) return { ok: false as const, error: "Solo un administrador de plataforma asigna planes." };
    const exists = await sql<{ id: string }>`select id from workspaces where id = ${workspaceId}`;
    if (!exists[0]) return { ok: false as const, error: "Espacio no encontrado." };
    await sql`update workspaces set plan_id = ${planId}, updated_at = now() where id = ${workspaceId}`;
    await sql`insert into subscriptions (id, workspace_id, plan_id, status, note, created_by)
      values (${nid()}, ${workspaceId}, ${planId}, 'asignado', 'Asignación manual. No es un cobro.', ${context.userId})`;
    await log(sql, workspaceId, context.userId, "asignar_plan", "workspace", workspaceId, planId);
    return { ok: true as const, data: { planId, notice: "Plan asignado por administración. No hubo cobro." } };
  });

export const listAllWorkspaces = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const sql = await getSql();
    if (!(await isAdmin(sql, context.userId))) return { ok: false as const, error: "Solo administración de plataforma." };
    const rows = await sql<{ id: string; name: string; plan_id: string; plan_name: string }>`
      select w.id, w.name, w.plan_id, p.name as plan_name from workspaces w join plans p on p.id = w.plan_id order by w.created_at desc
    `;
    return { ok: true as const, data: rows };
  });
