import { startReports } from '@minomarkt/observing/sentry';
import { init } from '@sentry/bun';

const { REDIS_URL, WORKER_MODE } = process.env;

if (REDIS_URL) {
    await startReports({
        program: WORKER_MODE === 'worker' ? 'worker' : 'medusa',
        redisAddress: REDIS_URL,
        start: init,
    });
}
