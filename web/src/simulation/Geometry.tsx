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
    <mesh position={at}>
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
    <mesh position-x={x} rotation-z={-Math.PI / 2}>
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
    <mesh>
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
}: {
  text: string
  at: XYZ
  width?: number
  color?: string
}) {
  const texture = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 512
    canvas.height = 100
    const ctx = canvas.getContext('2d')!
    ctx.fillStyle = '#112937'
    ctx.fillRect(0, 0, 512, 100)
    ctx.strokeStyle = '#7294a4'
    ctx.lineWidth = 4
    ctx.strokeRect(2, 2, 508, 96)
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.font = 'bold 48px "Segoe UI", sans-serif'
    ctx.fillStyle = color
    ctx.fillText(text, 256, 51, 480)
    const map = new CanvasTexture(canvas)
    map.colorSpace = SRGBColorSpace
    map.minFilter = LinearFilter
    map.generateMipmaps = false
    return map
  }, [color, text])
  useEffect(() => () => texture.dispose(), [texture])
  return (
    <sprite position={at} scale={[width, (width * 100) / 512, 1]}>
      <spriteMaterial map={texture} toneMapped={false} />
    </sprite>
  )
}
