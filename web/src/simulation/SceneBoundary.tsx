import { Component, type ReactNode } from 'react'

export default class SceneBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    if (!this.state.failed) return this.props.children
    return (
      <div className="scene-fallback" role="status">
        <b>3D view unavailable</b>
        <p>Use a browser with WebGL 2 and graphics acceleration, or use the lesson controls below.</p>
        <button type="button" className="secondary" onClick={() => this.setState({ failed: false })}>
          Retry 3D view
        </button>
      </div>
    )
  }
}
