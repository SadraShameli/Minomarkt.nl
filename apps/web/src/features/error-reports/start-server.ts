import { followMeasuring } from '@minomarkt/observing/measuring';
import { startReports } from '@minomarkt/observing/sentry';
import { init } from '@sentry/nextjs';

import { environment } from '~/environment';

export async function startObserving(): Promise<void> {
    const { MEASUREMENTS_FOLDER, REDIS_URL } = environment;
    await startReports({
        program: 'web',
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
