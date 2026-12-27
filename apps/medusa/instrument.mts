import { startReports } from '@minomarkt/observing/sentry';
import { init } from '@sentry/bun';

const { WORKER_MODE } = process.env;

startReports({
    program: WORKER_MODE === 'worker' ? 'worker' : 'medusa',
    start: init,
});
