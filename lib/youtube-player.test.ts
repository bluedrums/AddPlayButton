import assert from "node:assert/strict";
import test from "node:test";
import {
  buildYouTubeEmbedUrl,
  buildYouTubeInWindowSignInUrl,
  readYouTubeVideoId,
  YOUTUBE_IFRAME_ALLOW,
} from "./youtube-player.ts";

const STORED = "https://www.youtube.com/embed/dQw4w9WgXcQ?autoplay=1";

test("rebuilds a YouTube embed onto www.youtube.com with this page as origin", () => {
  const embed = new URL(
    buildYouTubeEmbedUrl({
      embedUrl: "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?start=12&list=PLtest_01",
      parentOrigin: "https://addplaybutton.xyz/player",
    })
  );

  assert.equal(embed.origin, "https://www.youtube.com");
  assert.equal(embed.pathname, "/embed/dQw4w9WgXcQ");
  assert.equal(embed.searchParams.get("autoplay"), "1");
  assert.equal(embed.searchParams.get("playsinline"), "1");
  assert.equal(embed.searchParams.get("origin"), "https://addplaybutton.xyz");
  assert.equal(embed.searchParams.get("widget_referrer"), "https://addplaybutton.xyz");
  assert.equal(embed.searchParams.get("start"), "12");
  assert.equal(embed.searchParams.get("list"), "PLtest_01");
});

test("sign-in stays on a main-frame Google URL that returns to the same embed", () => {
  const embedUrl = buildYouTubeEmbedUrl({
    embedUrl: STORED,
    parentOrigin: "https://addplaybutton.xyz",
  });
  const signIn = new URL(buildYouTubeInWindowSignInUrl(embedUrl));

  assert.equal(signIn.origin, "https://accounts.google.com");
  assert.equal(signIn.pathname, "/ServiceLogin");
  assert.equal(signIn.searchParams.get("service"), "youtube");
  assert.equal(signIn.searchParams.get("passive"), "true");
  assert.equal(signIn.searchParams.get("continue"), embedUrl);
  assert.equal(signIn.searchParams.get("continue")?.includes("www.youtube.com/embed/dQw4w9WgXcQ"), true);
});

test("rejects hosts and ids that are not a YouTube embed", () => {
  assert.throws(
    () => readYouTubeVideoId("https://evil.example/embed/dQw4w9WgXcQ"),
    /not a YouTube player host/
  );
  assert.throws(
    () => readYouTubeVideoId("https://www.youtube.com/watch?v=dQw4w9WgXcQ"),
    /Could not read a YouTube video id/
  );
  assert.throws(
    () => readYouTubeVideoId("https://www.youtube.com/embed/abc"),
    /Could not read a YouTube video id/
  );
});

test("delegates storage access and federated sign-in to the iframe", () => {
  assert.match(YOUTUBE_IFRAME_ALLOW, /storage-access/);
  assert.match(YOUTUBE_IFRAME_ALLOW, /identity-credentials-get/);
  assert.doesNotMatch(YOUTUBE_IFRAME_ALLOW, /popups/);
});
