import { followMeasuring } from '@minomarkt/observing/measuring';
import { startReports } from '@minomarkt/observing/sentry';
import { init } from '@sentry/bun';

const { MEASUREMENTS_FOLDER, REDIS_URL, WORKER_MODE } = process.env;

if (REDIS_URL) {
    await startReports({
        program: WORKER_MODE === 'worker' ? 'worker' : 'medusa',
        redisAddress: REDIS_URL,
        start: init,
    });
    if (MEASUREMENTS_FOLDER) {
        await followMeasuring({
            folder: MEASUREMENTS_FOLDER,
            redis: REDIS_URL,
        });
    }
}
