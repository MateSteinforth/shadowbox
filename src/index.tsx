import * as Sentry from '@sentry/react';
import { render } from 'preact';
import App from './App';
import './styles.css';
import { watchAppUpdate } from './lib/appUpdate';
import { startDeviceLog } from './lib/deviceLog';
import { watchInstall } from './lib/install';

startDeviceLog();

if (import.meta.env.VITE_SENTRY_DSN) {
  Sentry.init({
    dsn: import.meta.env.VITE_SENTRY_DSN,
    sendDefaultPii: true,
  });
}

watchAppUpdate();
watchInstall();

const container = document.getElementById('app') || document.body;
container.replaceChildren();
render(<App />, container);
