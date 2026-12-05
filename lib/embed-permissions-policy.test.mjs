import assert from "node:assert/strict";
import test from "node:test";
import { buildEmbedPermissionsPolicy } from "./embed-permissions-policy.mjs";

test("media features are granted to embed origins and identity sign-in is delegated to YouTube", () => {
  const policy = buildEmbedPermissionsPolicy();

  assert.doesNotMatch(policy, /=\(\)/);
  assert.match(policy, /autoplay=\(self "https:\/\/www\.youtube\.com"/);
  assert.match(policy, /encrypted-media=\(.*"https:\/\/www\.youtube\.com"/);
  assert.match(policy, /fullscreen=\(.*"https:\/\/player\.vimeo\.com"/);
  assert.match(policy, /identity-credentials-get=\(.*"https:\/\/www\.youtube\.com"/);
  assert.match(policy, /"https:\/\/accounts\.google\.com"/);
  assert.match(policy, /"https:\/\/open\.spotify\.com"/);
});
