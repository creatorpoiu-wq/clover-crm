export type SignerRole = 'client_1' | 'client_2' | 'provider';

export interface ContractSignerRecord {
  id: SignerRole;
  roleLabel: string;
  name?: string | null;
  email?: string | null;
  required: boolean;
  status: 'pending' | 'signed';
  signatureDataUrl?: string | null;
  initials?: string | null;
  signedAt?: string | null;
  ipAddress?: string | null;
  userAgent?: string | null;
}

export interface ContractAuditEvent {
  event:
    | 'created'
    | 'sent'
    | 'viewed'
    | 'signed'
    | 'co_signer_added'
    | 'countersigned'
    | 'completed';
  actor: string;
  role?: string;
  timestamp: string;
  ipAddress?: string | null;
  userAgent?: string | null;
  documentHashSha256?: string | null;
  note?: string | null;
}

export interface ContractSignersMetadata {
  version: 1;
  requireDualClientSigners?: boolean;
  requireProviderCountersign?: boolean;
  client1: ContractSignerRecord;
  client2?: ContractSignerRecord;
  provider: ContractSignerRecord;
  documentHashSha256?: string | null;
  auditEvents: ContractAuditEvent[];
}

export interface SignersFallbackContext {
  clientName?: string | null;
  clientEmail?: string | null;
  clientSignature?: string | null;
  providerName?: string | null;
  providerSignature?: string | null;
  signedDate?: string | null;
  status?: string | null;
}

function parseRawSigners(raw: unknown): any {
  if (!raw) return null;
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : null;
    } catch {
      return null;
    }
  }
  if (typeof raw === 'object') {
    return raw;
  }
  return null;
}

function normalizeRecord(
  rawRec: any,
  defaults: ContractSignerRecord
): ContractSignerRecord {
  if (!rawRec || typeof rawRec !== 'object') {
    return { ...defaults };
  }
  const hasSig = Boolean(rawRec.signatureDataUrl || defaults.signatureDataUrl);
  return {
    id: defaults.id,
    roleLabel:
      typeof rawRec.roleLabel === 'string' && rawRec.roleLabel.trim()
        ? rawRec.roleLabel.trim()
        : defaults.roleLabel,
    name:
      typeof rawRec.name === 'string' && rawRec.name.trim()
        ? rawRec.name.trim()
        : defaults.name ?? null,
    email:
      typeof rawRec.email === 'string' && rawRec.email.trim()
        ? rawRec.email.trim()
        : defaults.email ?? null,
    required:
      typeof rawRec.required === 'boolean' ? rawRec.required : defaults.required,
    status:
      rawRec.status === 'signed' || hasSig ? 'signed' : 'pending',
    signatureDataUrl: rawRec.signatureDataUrl ?? defaults.signatureDataUrl ?? null,
    initials: typeof rawRec.initials === 'string' ? rawRec.initials : defaults.initials ?? null,
    signedAt: rawRec.signedAt ?? defaults.signedAt ?? null,
    ipAddress: rawRec.ipAddress ?? null,
    userAgent: rawRec.userAgent ?? null,
  };
}

export function normalizeSignersMeta(
  rawSigners: unknown,
  fallback?: SignersFallbackContext
): ContractSignersMetadata {
  const rawParsed = parseRawSigners(rawSigners);
  const parsed = Array.isArray(rawParsed)
    ? {
        requireDualClientSigners: rawParsed.length > 1,
        client1: rawParsed[0] ? { name: rawParsed[0].name, email: rawParsed[0].email } : undefined,
        client2: rawParsed[1] ? { name: rawParsed[1].name, email: rawParsed[1].email, required: true } : undefined,
      }
    : rawParsed;
  const client1Signed = Boolean(fallback?.clientSignature);
  const providerSigned = Boolean(fallback?.providerSignature);

  const client1 = normalizeRecord(parsed?.client1, {
    id: 'client_1',
    roleLabel: 'Primary Client',
    name: fallback?.clientName || 'Client',
    email: fallback?.clientEmail || null,
    required: true,
    status: client1Signed ? 'signed' : 'pending',
    signatureDataUrl: fallback?.clientSignature || null,
    signedAt: client1Signed ? fallback?.signedDate || null : null,
  });

  const requireDual = Boolean(
    parsed?.requireDualClientSigners ||
      (parsed?.client2 && parsed.client2.required !== false && (parsed.client2.name || parsed.client2.email || parsed.client2.status === 'signed'))
  );

  let client2: ContractSignerRecord | undefined;
  if (parsed?.client2 || requireDual) {
    client2 = normalizeRecord(parsed?.client2, {
      id: 'client_2',
      roleLabel: 'Partner / Co-Signer',
      name: parsed?.client2?.name || null,
      email: parsed?.client2?.email || null,
      required: parsed?.client2?.required !== false,
      status: 'pending',
      signatureDataUrl: null,
      signedAt: null,
    });
  }

  const provider = normalizeRecord(parsed?.provider, {
    id: 'provider',
    roleLabel: 'Service Provider',
    name: fallback?.providerName || 'Studio Representative',
    email: null,
    required: Boolean(parsed?.requireProviderCountersign),
    status: providerSigned ? 'signed' : 'pending',
    signatureDataUrl: fallback?.providerSignature || null,
    signedAt: providerSigned ? fallback?.signedDate || null : null,
  });

  const auditEvents: ContractAuditEvent[] = Array.isArray(parsed?.auditEvents)
    ? parsed.auditEvents.filter(
        (ev: any) => ev && typeof ev === 'object' && typeof ev.event === 'string' && typeof ev.timestamp === 'string'
      )
    : [];

  return {
    version: 1,
    requireDualClientSigners: requireDual,
    requireProviderCountersign: Boolean(parsed?.requireProviderCountersign),
    client1,
    ...(client2 ? { client2 } : {}),
    provider,
    documentHashSha256:
      typeof parsed?.documentHashSha256 === 'string' ? parsed.documentHashSha256 : null,
    auditEvents,
  };
}

export function areAllRequiredClientsSigned(meta: ContractSignersMetadata): boolean {
  const c1Done = !meta.client1.required || meta.client1.status === 'signed';
  const c2Done =
    !meta.requireDualClientSigners ||
    !meta.client2 ||
    !meta.client2.required ||
    meta.client2.status === 'signed';
  return c1Done && c2Done;
}

export function computeContractSigningStatus(
  meta: ContractSignersMetadata
): 'Pending' | 'Partially Signed' | 'Signed' {
  const c1Done = meta.client1.status === 'signed';
  const c2Required = Boolean(meta.requireDualClientSigners && meta.client2?.required !== false);
  const c2Done = meta.client2?.status === 'signed';

  if (areAllRequiredClientsSigned(meta)) {
    if (meta.requireProviderCountersign && meta.provider.status !== 'signed') {
      return 'Partially Signed';
    }
    return 'Signed';
  }
  if (c1Done || (c2Required && c2Done)) {
    return 'Partially Signed';
  }
  return 'Pending';
}

export function getSignerList(meta: ContractSignersMetadata): ContractSignerRecord[] {
  const list: ContractSignerRecord[] = [meta.provider, meta.client1];
  if (meta.requireDualClientSigners && meta.client2) {
    list.push(meta.client2);
  }
  return list;
}
