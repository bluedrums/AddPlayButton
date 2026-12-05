const MEDIA_ORIGINS = [
  "self",
  "https://www.youtube.com",
  "https://youtube.com",
  "https://m.youtube.com",
  "https://www.youtube-nocookie.com",
  "https://player.vimeo.com",
  "https://open.spotify.com",
  "https://w.soundcloud.com",
  "https://www.mixcloud.com",
  "https://suno.com",
  "https://bandcamp.com",
  "https://embed.music.apple.com",
  "https://music.apple.com",
];

const IDENTITY_ORIGINS = [
  "self",
  "https://www.youtube.com",
  "https://www.youtube-nocookie.com",
  "https://accounts.google.com",
];

/**
 * Permissions-Policy for pages that embed third-party players.
 *
 * An empty allowlist (`()`) disables that feature on this document and every iframe.
 * The iframe `allow` attribute cannot turn it back on, so YouTube cannot play encrypted
 * media or use in-frame sign-in while autoplay, fullscreen, or encrypted-media are `()`.
 * `identity-credentials-get` defaults to same-origin only; YouTube is cross-origin and
 * needs it delegated or Google sign-in falls back to a popup.
 *
 * @returns {string}
 */
export function buildEmbedPermissionsPolicy() {
  const media = formatAllowList(MEDIA_ORIGINS);
  const identity = formatAllowList(IDENTITY_ORIGINS);
  return [
    `autoplay=(${media})`,
    `encrypted-media=(${media})`,
    `fullscreen=(${media})`,
    `identity-credentials-get=(${identity})`,
  ].join(", ");
}

/**
 * @param {string[]} origins
 * @returns {string}
 */
function formatAllowList(origins) {
  return origins
    .map((origin) => (origin === "self" ? "self" : `"${origin}"`))
    .join(" ");
}
