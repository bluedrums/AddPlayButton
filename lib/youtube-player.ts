const YOUTUBE_EMBED_HOSTS: ReadonlySet<string> = new Set([
  "www.youtube.com",
  "youtube.com",
  "m.youtube.com",
  "www.youtube-nocookie.com",
  "youtube-nocookie.com",
]);

const VIDEO_ID_PATTERN = /^[A-Za-z0-9_-]{6,64}$/;
const OPTIONAL_EMBED_PARAMS = ["start", "end", "list"] as const;

/**
 * Set when the viewer starts YouTube sign-in from this webview.
 * pageshow reads it after they come back so the embed reloads with the new cookie.
 */
export const YOUTUBE_AUTH_RETURN_KEY = "apb-youtube-auth-return";

/**
 * Delegated to the YouTube iframe.
 * `storage-access` lets the embed read the cookie set by an in-window sign-in.
 * `identity-credentials-get` lets Google use FedCM inside the frame instead of a popup.
 * The default for identity-credentials-get is same-origin only, so the parent must delegate it.
 */
export const YOUTUBE_IFRAME_ALLOW =
  "autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture; storage-access; identity-credentials-get";

export interface YouTubeEmbedRequest {
  embedUrl: string;
  parentOrigin: string;
}

export function isYouTubePlatform(platform: string): boolean {
  return platform.trim().toLowerCase() === "youtube";
}

export function readYouTubeVideoId(embedUrl: string): string {
  const parsed = parseAbsoluteUrl(embedUrl, "embed URL");
  if (!YOUTUBE_EMBED_HOSTS.has(parsed.hostname)) {
    throw new Error(
      `[youtube-player] Embed host "${parsed.hostname}" is not a YouTube player host. Expected www.youtube.com/embed/{id}.`
    );
  }

  const match = parsed.pathname.match(/^\/embed\/([^/]+)\/?$/);
  const videoId = match?.[1] ? decodeURIComponent(match[1]) : "";
  if (!VIDEO_ID_PATTERN.test(videoId)) {
    throw new Error(
      `[youtube-player] Could not read a YouTube video id from "${parsed.pathname}". Expected /embed/{id}.`
    );
  }
  return videoId;
}

/**
 * Rebuilds a stored embed so playback stays in this webview and YouTube receives our origin.
 * Privacy-enhanced nocookie hosts are rewritten to www.youtube.com; they cannot carry the sign-in cookie.
 */
export function buildYouTubeEmbedUrl(request: YouTubeEmbedRequest): string {
  const videoId = readYouTubeVideoId(request.embedUrl);
  const parentOrigin = parseAbsoluteUrl(request.parentOrigin, "parent origin");
  if (parentOrigin.protocol !== "https:" && parentOrigin.protocol !== "http:") {
    throw new Error(
      `[youtube-player] Parent origin protocol "${parentOrigin.protocol}" is not http(s). Expected the miniapp origin.`
    );
  }

  const source = new URL(request.embedUrl);
  const embed = new URL(`https://www.youtube.com/embed/${videoId}`);
  embed.searchParams.set("autoplay", "1");
  embed.searchParams.set("playsinline", "1");
  embed.searchParams.set("origin", parentOrigin.origin);
  embed.searchParams.set("widget_referrer", parentOrigin.origin);

  for (const key of OPTIONAL_EMBED_PARAMS) {
    const value = source.searchParams.get(key);
    if (value !== null && value.length > 0) {
      embed.searchParams.set(key, value);
    }
  }

  return embed.toString();
}

/**
 * Google sign-in as a main-frame navigation.
 * YouTube's own Sign in control uses a new window, which Farcaster opens in the system browser.
 * That browser does not share cookies with the miniapp webview, so the bot check never clears.
 * `continue` must be a YouTube URL; Google rejects every other host.
 */
export function buildYouTubeInWindowSignInUrl(embedUrl: string): string {
  readYouTubeVideoId(embedUrl);
  const embed = new URL(embedUrl);
  if (embed.origin !== "https://www.youtube.com") {
    throw new Error(
      `[youtube-player] In-window sign-in must continue to www.youtube.com, got "${embed.origin}". Rebuild the embed URL first.`
    );
  }

  const signIn = new URL("https://accounts.google.com/ServiceLogin");
  signIn.searchParams.set("service", "youtube");
  signIn.searchParams.set("continue", embed.href);
  signIn.searchParams.set("passive", "true");
  return signIn.toString();
}

function parseAbsoluteUrl(value: string, label: string): URL {
  try {
    const parsed = new URL(value);
    if (!parsed.protocol || parsed.hostname.length === 0) {
      throw new Error("missing host");
    }
    return parsed;
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    throw new Error(
      `[youtube-player] Invalid ${label} "${value}": ${reason}. Expected an absolute http(s) URL.`
    );
  }
}
