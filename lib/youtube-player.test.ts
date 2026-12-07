import assert from "node:assert/strict";
import test from "node:test";
import {
  buildYouTubeEmbedUrl,
  readYouTubeVideoId,
  YOUTUBE_IFRAME_ALLOW,
} from "./youtube-player.ts";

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
