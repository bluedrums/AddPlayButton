"use client"

import { useEffect, useRef, type ReactElement } from "react"
import { toast } from "sonner"
import { buildYouTubeInWindowSignInUrl, YOUTUBE_AUTH_RETURN_KEY } from "@/lib/youtube-player"

interface YouTubeInWindowSignInProps {
  embedUrl: string
  safeAreaBottom: number
  gutterHeight: number
  onReturned: () => void
}

const SIGN_IN_STILL_HERE_MS = 4000

/**
 * Starts YouTube sign-in in this webview.
 * An anchor or window.open is handed to the Farcaster host, which opens the system browser.
 * The system browser cookie jar is not the one the embedded player reads.
 */
export function YouTubeInWindowSignIn({
  embedUrl,
  safeAreaBottom,
  gutterHeight,
  onReturned,
}: YouTubeInWindowSignInProps): ReactElement {
  const attemptRef = useRef(0)
  const leftDocumentRef = useRef(false)
  const timeoutRef = useRef<number | null>(null)
  const signInUrl = buildYouTubeInWindowSignInUrl(embedUrl)

  useEffect(() => {
    const finishIfPending = (): void => {
      const pending = readReturnFlag()
      if (pending === null) {
        return
      }
      attemptRef.current += 1
      leftDocumentRef.current = false
      clearReturnFlag()
      onReturned()
    }

    const onPageHide = (): void => {
      leftDocumentRef.current = true
    }

    finishIfPending()
    window.addEventListener("pagehide", onPageHide)
    window.addEventListener("pageshow", finishIfPending)
    return () => {
      window.removeEventListener("pagehide", onPageHide)
      window.removeEventListener("pageshow", finishIfPending)
      if (timeoutRef.current !== null) {
        window.clearTimeout(timeoutRef.current)
        timeoutRef.current = null
      }
    }
  }, [onReturned])

  const handleSignIn = (): void => {
    const attempt = attemptRef.current + 1
    attemptRef.current = attempt
    leftDocumentRef.current = false
    try {
      sessionStorage.setItem(YOUTUBE_AUTH_RETURN_KEY, String(attempt))
    } catch (error) {
      const msg = `[YouTubeInWindowSignIn] Failed to remember this sign-in so the player can reload: ${formatError(error)}`
      console.error("❌ " + msg)
      toast.error(msg)
      throw new Error(msg)
    }

    if (timeoutRef.current !== null) {
      window.clearTimeout(timeoutRef.current)
    }
    timeoutRef.current = window.setTimeout(() => {
      reportIfSignInLeftTheWebview(attempt, attemptRef, leftDocumentRef)
    }, SIGN_IN_STILL_HERE_MS)

    window.location.assign(signInUrl)
  }

  return (
    <div
      className="absolute inset-x-0 z-10 flex items-center gap-3 bg-black px-3"
      style={{ bottom: safeAreaBottom, height: gutterHeight }}
    >
      <p id="youtube-signin-hint" className="min-w-0 flex-1 text-xs leading-4 text-white/80">
        Stays in this window. Use Back after you sign in.
      </p>
      <button
        type="button"
        onClick={handleSignIn}
        aria-describedby="youtube-signin-hint"
        data-youtube-signin="in-window"
        data-youtube-signin-url={signInUrl}
        style={{ transition: "transform 150ms cubic-bezier(0.23, 1, 0.32, 1)" }}
        className="inline-flex h-9 shrink-0 items-center rounded-full bg-white px-4 text-sm font-medium text-black motion-safe:active:scale-[0.97] motion-reduce:!transition-none motion-reduce:active:scale-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
      >
        Sign in here
      </button>
    </div>
  )
}

function readReturnFlag(): string | null {
  try {
    return sessionStorage.getItem(YOUTUBE_AUTH_RETURN_KEY)
  } catch (error) {
    const msg = `[YouTubeInWindowSignIn] Failed to read the sign-in return flag: ${formatError(error)}`
    console.error("❌ " + msg)
    toast.error(msg)
    throw new Error(msg)
  }
}

function reportIfSignInLeftTheWebview(
  attempt: number,
  attemptRef: { current: number },
  leftDocumentRef: { current: boolean }
): void {
  if (attemptRef.current !== attempt || leftDocumentRef.current) {
    return
  }
  clearReturnFlag()
  const msg =
    "[YouTubeInWindowSignIn] Sign-in did not stay in this window. The host opened another browser, so this player still has no YouTube cookie."
  console.error("❌ " + msg)
  toast.error("Sign-in opened outside this player. YouTube can only clear the check when the cookie is saved here.")
  throw new Error(msg)
}

function clearReturnFlag(): void {
  try {
    sessionStorage.removeItem(YOUTUBE_AUTH_RETURN_KEY)
  } catch (error) {
    const msg = `[YouTubeInWindowSignIn] Failed to clear the sign-in return flag: ${formatError(error)}`
    console.error("❌ " + msg)
    toast.error(msg)
    throw new Error(msg)
  }
}

function formatError(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}
