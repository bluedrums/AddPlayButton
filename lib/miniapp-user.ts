/**
 * Reads the signed-in person from a Farcaster mini app context.
 * Quilcast omits usernames that are only `fid:…` placeholders, and some hosts
 * send the FID as a string. Terminus sends the usual numeric fid and username.
 */
export interface MiniAppUser {
  fid: number;
  username: string;
  displayName: string;
  pfpUrl: string;
}

export function readFid(value: unknown): number | null {
  const fid = typeof value === 'number' ? value : typeof value === 'string' ? Number(value) : Number.NaN;
  if (!Number.isSafeInteger(fid) || fid <= 0) {
    return null;
  }
  return fid;
}

function text(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

export function readMiniAppUser(context: unknown): MiniAppUser | null {
  if (context === null || typeof context !== 'object' || !('user' in context)) {
    return null;
  }
  const user = (context as { user?: unknown }).user;
  if (user === null || typeof user !== 'object') {
    return null;
  }
  const record = user as Record<string, unknown>;
  const fid = readFid(record.fid);
  if (fid === null) {
    return null;
  }
  const rawUsername = text(record.username);
  const username = rawUsername && !rawUsername.startsWith('fid:') ? rawUsername : `fid-${fid}`;
  const displayName = text(record.displayName) || text(record.display_name) || username;
  const pfpUrl = text(record.pfpUrl) || text(record.pfp_url);
  return { fid, username, displayName, pfpUrl };
}
