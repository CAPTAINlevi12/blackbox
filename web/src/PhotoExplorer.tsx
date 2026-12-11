import { useEffect, useRef, useState } from 'react'
import { Camera } from 'lucide-react'
import { message, post } from './lesson'

export default function PhotoExplorer({ enabled }: { enabled: boolean }) {
  const [file, setFile] = useState<Blob | null>(null)
  const [preview, setPreview] = useState('')
  const [stream, setStream] = useState<MediaStream | null>(null)
  const [reply, setReply] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [opening, setOpening] = useState(false)
  const video = useRef<HTMLVideoElement>(null)
  const tracks = useRef<MediaStream | null>(null)
  const generation = useRef(0)
  const request = useRef<AbortController | null>(null)

  useEffect(
    () => () => {
      generation.current++
      tracks.current?.getTracks().forEach((track) => track.stop())
      request.current?.abort()
    },
    [],
  )
  useEffect(() => {
    if (video.current) video.current.srcObject = stream
  }, [stream])
  useEffect(() => {
    if (!file) {
      setPreview('')
      return
    }
    const url = URL.createObjectURL(file)
    setPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [file])

  function stopCamera() {
    generation.current++
    tracks.current?.getTracks().forEach((track) => track.stop())
    tracks.current = null
    setOpening(false)
    setStream(null)
  }
  function choose(image: Blob | null) {
    request.current?.abort()
    stopCamera()
    setBusy(false)
    setReply('')
    setError('')
    setFile(null)
    if (!image) return
    if (
      !['image/jpeg', 'image/png', 'image/webp'].includes(image.type) ||
      image.size > 4 * 1024 * 1024
    ) {
      setError('Choose a JPEG, PNG or WebP image up to 4 MiB.')
      return
    }
    setFile(image)
  }
  async function openCamera() {
    const current = ++generation.current
    setError('')
    setOpening(true)
    try {
      if (!navigator.mediaDevices?.getUserMedia)
        throw new Error('A camera needs localhost or HTTPS. You can also choose an image.')
      const media = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
        audio: false,
      })
      if (generation.current !== current) {
        media.getTracks().forEach((track) => track.stop())
        return
      }
      tracks.current = media
      setStream(media)
    } catch (e) {
      if (current === generation.current) setError(message(e))
    } finally {
      if (current === generation.current) setOpening(false)
    }
  }
  function capture() {
    const player = video.current
    if (!player?.videoWidth) return
    const canvas = document.createElement('canvas')
    canvas.width = Math.min(1280, player.videoWidth)
    canvas.height = Math.round((canvas.width * player.videoHeight) / player.videoWidth)
    canvas.getContext('2d')?.drawImage(player, 0, 0, canvas.width, canvas.height)
    const current = generation.current
    canvas.toBlob(
      (image) => {
        if (current === generation.current) choose(image)
      },
      'image/jpeg',
      0.85,
    )
  }
  async function analyse() {
    if (!file || busy) return
    const controller = new AbortController()
    request.current = controller
    setBusy(true)
    setError('')
    setReply('')
    try {
      const result = await post<{ text: string }>('explore/image', file, controller.signal)
      if (!controller.signal.aborted) setReply(result.text)
    } catch (e) {
      if (!controller.signal.aborted) setError(message(e))
    } finally {
      if (!controller.signal.aborted) setBusy(false)
    }
  }

  return (
    <details
      className="photo-drawer"
      onToggle={(event) => {
        if (!event.currentTarget.open) stopCamera()
      }}
    >
      <summary>
        <Camera size={17} /> Explore your own object
      </summary>
      <p>
        Preview a photo on this device. Only <strong>Analyse this image</strong> sends the selected still
        to Gemini. BLACKBOX does not store the image.
      </p>
      <div className="actions">
        <label className="secondary upload-label">
          Choose image
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(e) => {
              choose(e.target.files?.[0] ?? null)
              e.target.value = ''
            }}
          />
        </label>
        {stream || opening ? (
          <button className="secondary" onClick={stopCamera}>
            Close camera
          </button>
        ) : (
          <button className="secondary" onClick={openCamera}>
            Open camera
          </button>
        )}
      </div>
      {stream && (
        <div className="capture">
          <video ref={video} autoPlay muted playsInline />
          <button className="secondary" onClick={capture}>
            Capture still
          </button>
        </div>
      )}
      {preview && (
        <div className="capture">
          <img src={preview} alt="Selected image, local preview" />
          <div className="actions">
            <button className="secondary" disabled={!enabled || busy} onClick={analyse}>
              {busy ? 'Analysing…' : 'Analyse this image'}
            </button>
            <button className="text-button" onClick={() => choose(null)}>
              Discard
            </button>
          </div>
        </div>
      )}
      {!enabled && (
        <p className="small-note">
          Reference mode · Live recognition needs a server-side Gemini key. You can finish the motor
          lesson without one.
        </p>
      )}
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {reply && (
        <div className="note" aria-live="polite">
          <strong>Gemini observation</strong>
          <p>{reply}</p>
        </div>
      )}
    </details>
  )
}
