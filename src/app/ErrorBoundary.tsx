import { setAddress } from './address';
import { Component, type ReactNode } from 'react';
export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }; static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? <main className="recover"><h1>This screen stopped working.</h1><p>Your files were not changed or sent anywhere. Reload to start again.</p><button className="tile" onClick={() => { setAddress(); location.reload(); }}>Reload</button></main> : this.props.children; }
}
