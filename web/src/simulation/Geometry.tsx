import { useEffect, useMemo } from 'react'
import { CanvasTexture, CatmullRomCurve3, LinearFilter, SRGBColorSpace, Vector3 } from 'three'

export type XYZ = [number, number, number]

export function Block({
  size,
  at = [0, 0, 0],
  color,
  metal = 0.22,
}: {
  size: XYZ
  at?: XYZ
  color: string
  metal?: number
}) {
  return (
    <mesh position={at} castShadow receiveShadow>
      <boxGeometry args={size} />
      <meshStandardMaterial color={color} metalness={metal} roughness={0.42} />
    </mesh>
  )
}

export function Axle({
  radius,
  length,
  x = 0,
  color,
  metal = 0.72,
}: {
  radius: number
  length: number
  x?: number
  color: string
  metal?: number
}) {
  return (
    <mesh position-x={x} rotation-z={-Math.PI / 2} castShadow receiveShadow>
      <cylinderGeometry args={[radius, radius, length, 36]} />
      <meshStandardMaterial color={color} metalness={metal} roughness={0.32} />
    </mesh>
  )
}

export function Cable({
  points,
  radius = 0.055,
  color,
}: {
  points: XYZ[]
  radius?: number
  color: string
}) {
  const curve = useMemo(() => new CatmullRomCurve3(points.map((p) => new Vector3(...p))), [points])
  return (
    <mesh castShadow receiveShadow>
      <tubeGeometry args={[curve, 36, radius, 8, false]} />
      <meshStandardMaterial color={color} roughness={0.55} />
    </mesh>
  )
}

/** Camera-facing names are ordinary raycast targets, useful for picking small terminals on touchscreens. */
export function Tag({
  text,
  at,
  width = 1.6,
  color = '#d9f2ff',
  display = false,
}: {
  text: string
  at: XYZ
  width?: number
  color?: string
  display?: boolean
}) {
  const aspect = Math.min(6, Math.max(1.8, text.length * 0.52 + 0.85))
  const texture = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = Math.ceil(100 * aspect)
    canvas.height = 100
    const ctx = canvas.getContext('2d')!
    ctx.fillStyle = display ? '#182e33' : '#f9fbfb'
    ctx.fillRect(0, 0, canvas.width, 100)
    ctx.strokeStyle = display ? '#64847d' : '#708b92'
    ctx.lineWidth = 3
    ctx.strokeRect(2, 2, canvas.width - 4, 96)
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.font = display ? 'bold 53px Consolas, monospace' : '600 51px "Segoe UI", sans-serif'
    ctx.fillStyle = display ? color : '#203e48'
    ctx.fillText(text, canvas.width / 2, 51, canvas.width - 20)
    const map = new CanvasTexture(canvas)
    map.colorSpace = SRGBColorSpace
    map.minFilter = LinearFilter
    map.generateMipmaps = false
    return map
  }, [aspect, color, display, text])
  useEffect(() => () => texture.dispose(), [texture])
  return (
    <sprite position={at} scale={[width, Math.min(width / aspect, 0.34), 1]}>
      <spriteMaterial map={texture} toneMapped={false} />
    </sprite>
  )
}
