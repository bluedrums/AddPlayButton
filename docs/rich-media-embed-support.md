# Rich Media Embed Support with AddPlayButton

**Audience:** HyperSnap client developers

## Ask

Give AddPlayButton one shared WebView cookie jar for media providers (YouTube, Apple Music, Bandcamp, Spotify, and similar). Do not build a player framework, per-provider integrations, or a shared embed library in your client. Playback stays in the AddPlayButton mini app; every HyperSnap client that already loads mini apps gets it once this policy is in place.

Browsers partition cookies per top-level site, so a provider login inside an iframe does not stick when control returns to the mini app. Shipping the same media stack into each of the six or seven HyperSnap clients would be a large tax. Quilcast is a monolithic app with no reusable embed or storage package, so a per-client PR is the wrong lever. One cookie-jar policy change is enough.

## Steps for client developers

1. **Share the cookie jar.** Configure the WebView that hosts mini apps so cookies for AddPlayButton’s provider origins are not isolated per top-level site.

2. **Allow third-party cookie writes.** Do not block cookie writes from that WebView for those provider origins after the user starts a sign-in.

3. **Allow Storage Access after a gesture.** Where the platform uses the Storage Access API (or an equivalent), permit it after a clear user gesture so the mini app can reattach a provider session.

4. **Leave login flows to the mini app.** Each provider’s handshake, allow-lists, and Storage Access usage stay hardcoded in AddPlayButton. Your client only provides the shared jar.

5. **Verify.** Open AddPlayButton in your client, sign in through a provider iframe (for example Apple Music or YouTube), return to the mini app, and confirm the session still works without signing in again.

## What is generic vs per-provider

| Generic (your change) | Per-provider (AddPlayButton’s job) |
| --- | --- |
| One shared WebView cookie jar | Bespoke login handshake |
| Cookie writes not partitioned or blocked for provider origins | Storage Access prompts and identity origin allow-lists |
| | Player UI and OEmbed rendering |

## What is not a generic fix

Do not expect these to replace the cookie-jar change:

- **CHIPS** cannot carry a first-party login into a third-party iframe.
- **FedCM** only works if the provider opts in.
- **postMessage** only works if both the mini app and the provider agree on a protocol.

Those are useful for other problems. They do not substitute for a shared cookie jar in the host WebView.
