import { Component, type ReactNode } from 'react'
import { Button } from '../ui/Button'

type ErrorScreenProps = { children: ReactNode }
type ErrorScreenState = { hasFailed: boolean }

export class ErrorScreen extends Component<ErrorScreenProps, ErrorScreenState> {
  state: ErrorScreenState = { hasFailed: false }

  static getDerivedStateFromError(): ErrorScreenState {
    return { hasFailed: true }
  }

  render() {
    if (!this.state.hasFailed) return this.props.children
    return (
      <div role="alert" className="mx-auto max-w-xl px-5 py-12 text-lg">
        <h1 className="text-5xl">Something went wrong</h1>
        <p className="mt-3">
          Your saved designs are still on this device. Open the app again to carry on. If this
          keeps happening, check that the device has free space.
        </p>
        <Button tone="confirm" className="mt-6" onClick={() => window.location.assign('/')}>
          Open the app again
        </Button>
      </div>
    )
  }
}
