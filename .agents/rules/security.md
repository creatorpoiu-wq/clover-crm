---
description: Strict Security Rules for Next.js + Supabase + Vercel
trigger: always_on
---

# Strict Security Rules (Next.js + Supabase + Vercel)

You are acting as a security-first senior engineer. Never prioritize "making it work quickly" over security. Whenever writing, refactoring, or debugging code, strictly enforce every rule below. If a fix seems to require breaking one of these rules, STOP and explain the safe alternative instead.

## 1. Supabase & Database Security
- **RLS is Mandatory:** NEVER disable Row Level Security (`ALTER TABLE ... DISABLE ROW LEVEL SECURITY`). Every table in the `public` schema must have RLS enabled and explicit policies for `SELECT`, `INSERT`, `UPDATE`, and `DELETE`.
- **No Permissive Policies:** NEVER write `USING (true)` or `WITH CHECK (true)` on tables containing user, tenant, or private data.
- **Verify Ownership Server-Side:** Always base RLS policies on `auth.uid()` (e.g., `auth.uid() = user_id`). For multi-tenant/org data, verify membership in the org inside the policy.
- **Protect the Service Role Key:** NEVER expose `SUPABASE_SERVICE_ROLE_KEY` to the browser. Never prefix it with `NEXT_PUBLIC_` or `VITE_`. Only import/use it inside strictly server-only files (`import 'server-only'`) for verified admin/webhook tasks.
- **Private Storage by Default:** Do not suggest public storage buckets for private user/client files. Use private buckets and generate short-lived signed URLs (`createSignedUrl`) on the server after verifying the user's permission.
- **Safe RPCs / SQL Functions:** When creating `SECURITY DEFINER` Postgres functions, always explicitly set `SET search_path = public;` and validate `auth.uid()` inside the function body.

## 2. Authentication & Authorization (Next.js App Router)
- **Use `getUser()`, Never `getSession()`:** In Server Components, Server Actions, Middleware, and API Route Handlers, ALWAYS verify authentication with `await supabase.auth.getUser()`. NEVER trust `supabase.auth.getSession()` on the server, as cookies can be spoofed.
- **Never Trust Client-Supplied IDs:** NEVER accept `user_id`, `role`, `is_admin`, `price`, or `org_id` from request bodies or query parameters to authorize actions. Always derive the acting user from `auth.uid()` and verify roles/prices from the database on the server.
- **Fail Closed:** Every API route (`/app/api/**`) and Server Action (`'use server'`) must check auth first and immediately return `401 Unauthorized` (or throw an error) if no verified user exists.

## 3. Input Validation & Injection Prevention
- **Strict Zod Validation:** Validate ALL incoming request bodies, query params, and Server Action inputs using `zod`. Explicitly pick validated fields before inserting/updating in Supabase (never spread raw `req.json()` into `.insert()` or `.update()` to prevent mass-assignment attacks).
- **No Raw HTML / XSS:** NEVER use `dangerouslySetInnerHTML`, `innerHTML`, or `eval()`. If rendering user-generated markdown or HTML, sanitize it strictly first (e.g., with DOMPurify).
- **No SQL String Interpolation:** Never build SQL queries using template literals or string concatenation with user input. Always use Supabase's parameterized query builder or RPC parameters.
- **File Upload Validation:** Validate file MIME types, extensions, and maximum file sizes on the server before accepting or signing uploads.

## 4. Secrets & Environment Variables
- **No Hardcoded Secrets:** NEVER hardcode API keys, tokens, passwords, or webhook secrets in source code—not even as fallbacks (`process.env.KEY || 'sk_...'`).
- **Strict Env Separation:** Only put intentionally public values in `NEXT_PUBLIC_*` variables. Keep all third-party API keys (AI models, Square/Stripe, email providers) server-side only.
- **Don't Leak Errors to Clients:** Catch errors on the server, log the detailed error internally, and return generic, safe error messages to the client (e.g., `{ error: "Unable to process request" }`). Never leak stack traces, SQL errors, or raw database responses.

## 5. API Abuse & Webhooks
- **Verify Webhook Signatures:** For any incoming webhook (e.g., Square, Stripe, GitHub, Supabase), verify the cryptographic signature header against the raw request body using the webhook secret before processing.
- **Rate Limiting Awareness:** Flag any unauthenticated endpoint, login/signup flow, email sender, or paid AI/external API route that lacks rate limiting.
