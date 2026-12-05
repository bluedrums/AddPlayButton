import assert from "node:assert/strict";
import test from "node:test";
import {
  buildYouTubeEmbedUrl,
  buildYouTubeInWindowSignInUrl,
  buildYouTubeWatchUrl,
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

test("sign-in opens the watch page, which does not Error 153 the way a bare embed does", () => {
  const embedUrl = buildYouTubeEmbedUrl({
    embedUrl: "https://www.youtube.com/embed/dQw4w9WgXcQ?autoplay=1&start=12&list=PLtest_01",
    parentOrigin: "https://addplaybutton.xyz",
  });
  const watch = new URL(buildYouTubeWatchUrl(embedUrl));
  const signIn = new URL(buildYouTubeInWindowSignInUrl(embedUrl));

  assert.equal(watch.origin, "https://www.youtube.com");
  assert.equal(watch.pathname, "/watch");
  assert.equal(watch.searchParams.get("v"), "dQw4w9WgXcQ");
  assert.equal(watch.searchParams.get("t"), "12s");
  assert.equal(watch.searchParams.get("list"), "PLtest_01");
  assert.equal(signIn.href, watch.href);
  assert.equal(signIn.pathname.includes("/embed/"), false);
  assert.equal(signIn.searchParams.get("origin"), null);
});

test("refuses a watch URL when the embed start time is not a number of seconds", () => {
  assert.throws(
    () => buildYouTubeWatchUrl("https://www.youtube.com/embed/dQw4w9WgXcQ?start=8s"),
    /Invalid start "8s"/
  );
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
