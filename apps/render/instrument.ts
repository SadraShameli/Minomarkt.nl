import { startReports } from '@minomarkt/observability/sentry';
import { init } from '@sentry/bun';

startReports({ program: 'render', start: init });
