import { lazy, Suspense } from 'react'
import SceneBoundary from './simulation/SceneBoundary'
import type { SimulationProps } from './simulation/types'
import './simulation.css'

const Scene = lazy(() => import('./simulation/Scenes'))

export default function Simulation(props: SimulationProps) {
  return (
    <SceneBoundary>
      <Suspense
        fallback={
          <div role="status" className="scene-fallback">
            Preparing the 3D workbench…
          </div>
        }
      >
        <Scene {...props} />
      </Suspense>
    </SceneBoundary>
  )
}
