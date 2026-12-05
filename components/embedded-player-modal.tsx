"use client"

import { useState, useEffect, useLayoutEffect, useCallback } from "react"
import { YouTubeInWindowSignIn } from "@/components/youtube-in-window-signin"
import { buildYouTubeEmbedUrl, isYouTubePlatform, YOUTUBE_IFRAME_ALLOW } from "@/lib/youtube-player"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader } from "@/components/ui/card"
import { Alert, AlertDescription } from "@/components/ui/alert"
import {
  X,
  ExternalLink,
  Share,
  Copy,
  Check,
  Music,
  Volume2,
  VolumeX,
  Maximize2,
  Minimize2,
  ImageIcon,
  Sparkles,
  ChevronLeft,
  ChevronRight,
} from "lucide-react"
import { toast } from "sonner"
import { cn } from "@/lib/utils"

interface PlayButton {
  id: string
  url: string
  platform: string
  title: string
  artist?: string
  embedUrl: string
  coverImage?: string
  createdAt: Date
}

interface PlaylistContext {
  playlist: {
    id: number
    name: string
    play_buttons?: PlayButton[]
  } | null
  currentIndex: number
  onTrackChange: (index: number) => void
  isFromCast?: boolean
  autoAdvance?: {
    enabled: boolean
    timeoutMinutes: number
    loop?: boolean
  }
}

interface EmbeddedPlayerModalProps {
  isOpen: boolean
  onClose: () => void
  playButton: PlayButton
  showCastSuccess?: boolean
  castUrl?: string
  safeArea?: { top: number; bottom: number; left: number; right: number }
  playlistContext?: PlaylistContext
}

export function EmbeddedPlayerModal({
  isOpen,
  onClose,
  playButton,
  showCastSuccess = false,
  castUrl,
  safeArea = { top: 0, bottom: 0, left: 0, right: 0 },
  playlistContext,
}: EmbeddedPlayerModalProps) {
  const [isMuted, setIsMuted] = useState(false)
  const [copied, setCopied] = useState(false)
  const [isFullOverlay, setIsFullOverlay] = useState(false); // New state for full-overlay mode
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [youtubeReloadKey, setYoutubeReloadKey] = useState(0)
  const handleYouTubeReturned = useCallback(() => {
    setYoutubeReloadKey((key) => key + 1)
  }, [])
  const youtubeEmbed = resolveYouTubeEmbed(isOpen, playButton.platform, playButton.embedUrl)
  const playerError = youtubeEmbed?.error ?? null

  useEffect(() => {
    if (playerError === null) {
      return
    }
    console.error("❌ " + playerError)
    toast.error(playerError)
    throw new Error(playerError)
  }, [playerError])

  // Reset state when modal opens/closes
  useEffect(() => {
    if (!isOpen) {
      setIsMuted(false)
      setCopied(false)
      setIsFullscreen(false)
      // Exit fullscreen when modal closes
      if (isFullscreen) {
        handleExitFullscreen()
      }
    }
  }, [isOpen, isFullscreen])

  useLayoutEffect(() => {
    if (!isOpen) {
      setIsFullOverlay(false)
      return
    }

    setIsFullOverlay(true)
    const body = document.body
    const countKey = "playerModalOpenCount"
    const currentCount = Number(body.dataset[countKey] ?? "0") || 0
    const nextCount = currentCount + 1

    body.dataset[countKey] = String(nextCount)
    body.classList.add("player-modal-open")

    return () => {
      const latestCount = Number(body.dataset[countKey] ?? "0") || 0
      const decremented = Math.max(0, latestCount - 1)

      if (decremented === 0) {
        delete body.dataset[countKey]
        body.classList.remove("player-modal-open")
        return
      }

      body.dataset[countKey] = String(decremented)
    }
  }, [isOpen])

  // Handle ESC key to exit fullscreen
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && isFullscreen) {
        handleExitFullscreen()
      }
    }

    if (isOpen && isFullscreen) {
      document.addEventListener('keydown', handleKeyDown)
      return () => {
        document.removeEventListener('keydown', handleKeyDown)
      }
    }
  }, [isOpen, isFullscreen]);

  // Handle fullscreen functionality using native browser API
  const handleFullscreen = async () => {
    try {
      if (!isFullscreen) {
        // Request fullscreen on the modal container
        const modalElement = document.getElementById('player-modal-container')
        if (modalElement && modalElement.requestFullscreen) {
          await modalElement.requestFullscreen()
          setIsFullscreen(true)
          toast.success("Entered fullscreen mode")
        } else {
          toast.error("Fullscreen not supported")
        }
      } else {
        // Exit fullscreen
        if (document.exitFullscreen) {
          await document.exitFullscreen()
          setIsFullscreen(false)
          toast.success("Exited fullscreen mode")
        }
      }
    } catch (error) {
      console.error("Fullscreen error:", error)
      toast.error("Fullscreen not available")
    }
  }

  const handleExitFullscreen = async () => {
    try {
      if (document.exitFullscreen) {
        await document.exitFullscreen()
        setIsFullscreen(false)
      }
    } catch (error) {
      console.error("Exit fullscreen error:", error)
    }
  }

  // Listen for fullscreen changes
  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement)
    }

    if (isOpen) {
      document.addEventListener('fullscreenchange', handleFullscreenChange)
      document.addEventListener('webkitfullscreenchange', handleFullscreenChange)

      return () => {
        document.removeEventListener('fullscreenchange', handleFullscreenChange)
        document.removeEventListener('webkitfullscreenchange', handleFullscreenChange)
      }
    }
  }, [isOpen])

  const handleShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: `${playButton.title} - ${playButton.platform}`,
          text: `Check out this ${playButton.platform} track: ${playButton.title}${playButton.artist ? ` by ${playButton.artist}` : ""}`,
          url: playButton.url,
        })
      } catch (error) {
        console.log("Share cancelled or failed:", error)
      }
    } else {
      handleCopyLink()
    }
  }

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(playButton.url)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
      toast.success("Link copied to clipboard")
    } catch (error) {
      console.error("Failed to copy link:", error)
      toast.error("Failed to copy link")
    }
  }

  // Playlist navigation functions
  const goToNextTrack = () => {
    if (!playlistContext) return

    const { playlist, currentIndex, onTrackChange, autoAdvance } = playlistContext
    if (!playlist || !playlist.play_buttons) return

    const loop = autoAdvance?.loop ?? false
    const isLastTrack = currentIndex >= playlist.play_buttons.length - 1

    if (isLastTrack) {
      // If at last track and loop is enabled, go to first track
      if (loop) {
        onTrackChange(0)
      }
      // Otherwise, stay on last track (no action)
      return
    }

    // Move to next track
    const nextIndex = currentIndex + 1
    onTrackChange(nextIndex)
  }

  const goToPreviousTrack = () => {
    if (!playlistContext) return

    const { currentIndex, onTrackChange } = playlistContext
    if (currentIndex <= 0) return

    const prevIndex = currentIndex - 1
    onTrackChange(prevIndex)
  }

  // Handle automatic track progression when current track ends
  useEffect(() => {
    if (!playlistContext) return

    const { playlist, currentIndex, autoAdvance } = playlistContext
    if (!playlist || !playlist.play_buttons) return

    // Check if auto-advance is enabled
    const enabled = autoAdvance?.enabled ?? false
    if (!enabled) return

    // If we're at the last track and loop is not enabled, don't auto-advance
    const loop = autoAdvance?.loop ?? false
    const isLastTrack = currentIndex >= playlist.play_buttons.length - 1
    if (isLastTrack && !loop) return

    // Use configurable timeout or default to 4 minutes
    const timeoutMinutes = autoAdvance?.timeoutMinutes ?? 4
    const timeoutMs = timeoutMinutes * 60 * 1000

    const autoAdvanceTimeout = setTimeout(() => {
      if (isLastTrack && loop) {
        console.log(`Looping playlist after ${timeoutMinutes} minutes`)
      } else {
        console.log(`Auto-advancing to next track after ${timeoutMinutes} minutes`)
      }
      goToNextTrack()
    }, timeoutMs)

    return () => clearTimeout(autoAdvanceTimeout)
  }, [playlistContext, playButton.id]) // Re-run when track changes

  const toggleFullOverlay = () => {
    setIsFullOverlay(!isFullOverlay);
  };

  const getPlatformColor = (platform: string) => {
    switch (platform.toLowerCase()) {
      case "spotify":
        return "bg-green-500"
      case "apple music":
        return "bg-gray-800"
      case "youtube":
        return "bg-red-500"
      case "soundcloud":
        return "bg-orange-500"
      case "suno":
        return "bg-purple-500"
      case "bandcamp":
        return "bg-blue-500"
      default:
        return "bg-purple-500"
    }
  }

  // Check if the embed URL is from Suno
  const isSunoEmbed = (embedUrl: string) => {
    try {
      const url = new URL(embedUrl)
      return url.hostname === "suno.com" && url.pathname.startsWith("/embed/")
    } catch {
      return false
    }
  }

  // Check if the embed URL is from Bandcamp
  const isBandcampEmbed = (embedUrl: string) => {
    try {
      const url = new URL(embedUrl)
      return url.hostname === "bandcamp.com" && url.pathname.startsWith("/EmbeddedPlayer/")
    } catch {
      return false
    }
  }

  const getEmbedReferrerPolicy = (embedUrl: string) => {
    if (isBandcampEmbed(embedUrl)) {
      // Bandcamp can behave inconsistently in webviews when a referrer is forwarded.
      return "no-referrer"
    }
    if (isSunoEmbed(embedUrl)) {
      return "no-referrer-when-downgrade"
    }
    return undefined
  }

  const isVideoEmbedPlatform = (platform: string) => {
    const normalized = platform.toLowerCase()
    return normalized === "youtube" || normalized === "vimeo"
  }

  const playerSrc = youtubeEmbed ? youtubeEmbed.embedUrl : playButton.embedUrl
  // YouTube needs a row under the video for in-window sign-in. That control has to live
  // outside the iframe: the bot-check button inside the frame opens the system browser.
  const youtubeGutter = 76
  const controlGutterBottom = youtubeEmbed ? youtubeGutter : isVideoEmbedPlatform(playButton.platform) ? 56 : 10
  const iframeAllow = youtubeEmbed ? YOUTUBE_IFRAME_ALLOW : "autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"

  return (
    <>
      {isOpen && (
        <div
          id="player-modal-container"
          className={cn(
            // Keep modal above any persistent chrome (main nav uses a very high z-index).
            "fixed inset-0 z-[1000001] bg-black",
          )}
        >
          {/* Centered content wrapper */}
          <div
            className="relative w-full h-full"
            style={{
              // Use padding (not margins) so safe-area insets do not increase total height.
              paddingTop: `${safeArea.top}px`,
              paddingBottom: `${safeArea.bottom + controlGutterBottom}px`,
              paddingLeft: `${safeArea.left}px`,
              paddingRight: `${safeArea.right}px`,
            }}
          >
            {/* Control buttons */}
            <div className="absolute top-2 left-1/2 transform -translate-x-1/2 flex gap-2 z-10">
              {/* Previous track button - only show if playlist context exists */}
              {playlistContext && (
                <Button
                  onClick={goToPreviousTrack}
                  disabled={playlistContext.currentIndex <= 0}
                  className="h-8 w-8 p-0 text-white bg-black/30 hover:bg-black/50 disabled:opacity-50 disabled:cursor-not-allowed"
                  title="Previous track"
                >
                  <ChevronLeft className="w-5 h-5" />
                </Button>
              )}

              {/* Fullscreen button - disabled for now */}
{/*               <Button
                onClick={handleFullscreen}
                className="h-8 w-8 p-0 text-white bg-black/30 hover:bg-black/50"
                title={isFullscreen ? "Exit fullscreen" : "Enter fullscreen"}
              >
                {isFullscreen ? (
                  <Minimize2 className="w-5 h-5" />
                ) : (
                  <Maximize2 className="w-5 h-5" />
                )}
              </Button> */}

              {/* Close button */}
              <Button onClick={onClose} className="h-8 w-8 p-0 text-white bg-black/30 hover:bg-black/50">
                <X className="w-6 h-6" />
              </Button>

              {/* Next track button - only show if playlist context exists */}
              {playlistContext && (
                <Button
                  onClick={goToNextTrack}
                  disabled={!playlistContext.playlist || !playlistContext.playlist.play_buttons || playlistContext.currentIndex >= playlistContext.playlist.play_buttons.length - 1}
                  className="h-8 w-8 p-0 text-white bg-black/30 hover:bg-black/50 disabled:opacity-50 disabled:cursor-not-allowed"
                  title="Next track"
                >
                  <ChevronRight className="w-5 h-5" />
                </Button>
              )}
            </div>
            
            {/* Embedded Player - takes up the whole available space without overflow */}
            <div className="w-full h-full overflow-hidden">
              {playerError ? (
                <div role="alert" className="flex h-full items-center px-6 text-sm leading-5 text-white">
                  {playerError}
                </div>
              ) : playerSrc ? (
                <iframe
                  key={`${playButton.id}-${playerSrc}-${youtubeReloadKey}`}
                  src={playerSrc}
                  width="100%"
                  height="100%"
                  frameBorder="0"
                  allow={iframeAllow}
                  allowFullScreen
                  // Modal content should load immediately; lazy iframes can stall in some webviews.
                  loading="eager"
                  referrerPolicy={
                    youtubeEmbed
                      ? "strict-origin-when-cross-origin"
                      : getEmbedReferrerPolicy(playButton.embedUrl)
                  }
                  seamless={isBandcampEmbed(playButton.embedUrl) ? true : undefined}
                  scrolling="no"
                  className="block w-full h-full overflow-hidden"
                  title={`${playButton.title} - ${playButton.platform} Player`}
                />
              ) : null}
            </div>
            {youtubeEmbed?.embedUrl ? (
              <YouTubeInWindowSignIn
                embedUrl={youtubeEmbed.embedUrl}
                safeAreaBottom={safeArea.bottom}
                gutterHeight={youtubeGutter}
                onReturned={handleYouTubeReturned}
              />
            ) : null}
          </div>
        </div>
      )}
    </>
  )
}

interface ResolvedYouTubeEmbed {
  embedUrl: string | null
  error: string | null
}

function resolveYouTubeEmbed(isOpen: boolean, platform: string, embedUrl: string): ResolvedYouTubeEmbed | null {
  if (!isOpen || !isYouTubePlatform(platform)) {
    return null
  }
  if (typeof window === "undefined") {
    return { embedUrl: null, error: null }
  }
  try {
    return {
      embedUrl: buildYouTubeEmbedUrl({
        embedUrl,
        parentOrigin: window.location.origin,
      }),
      error: null,
    }
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error)
    return { embedUrl: null, error: msg }
  }
}
