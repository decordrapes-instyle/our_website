import { database, onValue, ref, set } from "../config/firebase";
import type { ProfileUser, Proposal, ProposalBranding } from "../types/proposal";
import { mergeBrandingWithUser, sanitizeFirebaseKey } from "./proposalMath";

const proposalsLocalKey = (uid?: string) =>
  uid ? `portal_proposals_${uid}` : "portal_proposals_anon";
const brandingLocalKey = (uid?: string) =>
  uid ? `portal_proposal_branding_${uid}` : "portal_proposal_branding_anon";

function readLocalJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeLocalJson<T>(key: string, value: T): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage quota errors
  }
}

/**
 * Strips `undefined` values recursively because Firebase RTDB rejects undefined properties.
 */
function stripUndefined<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefined(item)) as unknown as T;
  }
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefined(v);
      }
    }
    return out as T;
  }
  return value;
}

export function subscribeProposals(
  uid: string | undefined,
  onData: (proposals: Proposal[]) => void
): () => void {
  const localInitial = readLocalJson<Proposal[]>(proposalsLocalKey(uid), []);
  onData(
    [...localInitial].sort((a, b) => (b.updatedAt || b.createdAt) - (a.updatedAt || a.createdAt))
  );

  if (!uid) return () => {};

  const dbRef = ref(database, `users/${uid}/proposals`);
  return onValue(
    dbRef,
    (snapshot) => {
      const val = snapshot.val();
      if (!val || typeof val !== "object") {
        // Fallback to any local proposals if DB node is empty
        const local = readLocalJson<Proposal[]>(proposalsLocalKey(uid), []);
        onData(
          [...local].sort((a, b) => (b.updatedAt || b.createdAt) - (a.updatedAt || a.createdAt))
        );
        return;
      }
      const list = Object.values(val)
        .filter((item): item is Proposal => Boolean(item && typeof item === "object" && (item as Proposal).id))
        .sort((a, b) => (b.updatedAt || b.createdAt) - (a.updatedAt || a.createdAt));
      writeLocalJson(proposalsLocalKey(uid), list);
      onData(list);
    },
    (err) => {
      console.warn("Could not subscribe to proposals in Firebase; using local cache:", err);
      const local = readLocalJson<Proposal[]>(proposalsLocalKey(uid), []);
      onData(
        [...local].sort((a, b) => (b.updatedAt || b.createdAt) - (a.updatedAt || a.createdAt))
      );
    }
  );
}

export async function saveProposalRecord(
  uid: string | undefined,
  proposal: Proposal
): Promise<{ syncedRemote: boolean }> {
  const nextProposal: Proposal = {
    ...proposal,
    updatedAt: Date.now(),
  };

  // Always update local cache immediately for snappy UX
  const current = readLocalJson<Proposal[]>(proposalsLocalKey(uid), []);
  const idx = current.findIndex((p) => p.id === nextProposal.id);
  const updated =
    idx >= 0
      ? current.map((p) => (p.id === nextProposal.id ? nextProposal : p))
      : [nextProposal, ...current];
  writeLocalJson(proposalsLocalKey(uid), updated);

  if (!uid) return { syncedRemote: false };

  try {
    const safeId = sanitizeFirebaseKey(nextProposal.id);
    await set(ref(database, `users/${uid}/proposals/${safeId}`), stripUndefined(nextProposal));
    return { syncedRemote: true };
  } catch (err) {
    console.warn("Could not write proposal to Firebase; kept locally:", err);
    return { syncedRemote: false };
  }
}

export async function deleteProposalRecord(
  uid: string | undefined,
  proposalId: string
): Promise<{ syncedRemote: boolean }> {
  const current = readLocalJson<Proposal[]>(proposalsLocalKey(uid), []);
  writeLocalJson(
    proposalsLocalKey(uid),
    current.filter((p) => p.id !== proposalId)
  );

  if (!uid) return { syncedRemote: false };

  try {
    const safeId = sanitizeFirebaseKey(proposalId);
    await set(ref(database, `users/${uid}/proposals/${safeId}`), null);
    return { syncedRemote: true };
  } catch (err) {
    console.warn("Could not delete proposal from Firebase:", err);
    return { syncedRemote: false };
  }
}

export function subscribeProposalBranding(
  uid: string | undefined,
  user: ProfileUser | null | undefined,
  onData: (branding: ProposalBranding) => void
): () => void {
  const cached = readLocalJson<Partial<ProposalBranding> | null>(
    brandingLocalKey(uid),
    null
  );
  onData(mergeBrandingWithUser(cached, user));

  if (!uid) return () => {};

  const dbRef = ref(database, `users/${uid}/proposalBranding`);
  return onValue(
    dbRef,
    (snapshot) => {
      const val = snapshot.val() as Partial<ProposalBranding> | null;
      if (val && typeof val === "object") {
        writeLocalJson(brandingLocalKey(uid), val);
        onData(mergeBrandingWithUser(val, user));
      } else {
        const local = readLocalJson<Partial<ProposalBranding> | null>(
          brandingLocalKey(uid),
          null
        );
        onData(mergeBrandingWithUser(local, user));
      }
    },
    (err) => {
      console.warn("Could not subscribe to proposalBranding; using local cache:", err);
      const local = readLocalJson<Partial<ProposalBranding> | null>(
        brandingLocalKey(uid),
        null
      );
      onData(mergeBrandingWithUser(local, user));
    }
  );
}

export async function saveProposalBranding(
  uid: string | undefined,
  branding: ProposalBranding
): Promise<{ syncedRemote: boolean }> {
  const payload: ProposalBranding = {
    ...branding,
    updatedAt: Date.now(),
  };
  writeLocalJson(brandingLocalKey(uid), payload);

  if (!uid) return { syncedRemote: false };

  try {
    await set(ref(database, `users/${uid}/proposalBranding`), stripUndefined(payload));
    return { syncedRemote: true };
  } catch (err) {
    console.warn("Could not save proposalBranding to Firebase; kept locally:", err);
    return { syncedRemote: false };
  }
}
