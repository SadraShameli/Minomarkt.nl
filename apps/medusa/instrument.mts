import { startReports } from '@minomarkt/observability/sentry';
import { init } from '@sentry/bun';

const { WORKER_MODE } = process.env;

startReports({
    program: WORKER_MODE === 'worker' ? 'worker' : 'medusa',
    start: init,
});
