import { startReports } from '@minomarkt/observing/sentry';
import { init } from '@sentry/nextjs';

import { environment } from '~/environment';

export async function startObserving(): Promise<void> {
    await startReports({
        program: 'web',
        redisAddress: environment.REDIS_URL,
        start: init,
    });
}
