import { startReports } from '@minomarkt/observing/sentry';
import { init } from '@sentry/bun';

startReports({ program: 'render', start: init });
