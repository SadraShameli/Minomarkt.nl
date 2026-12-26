import { followMemory } from '@minomarkt/observing/memory';
import { startReports } from '@minomarkt/observing/sentry';
import { init } from '@sentry/bun';

const { REDIS_URL } = process.env;

if (REDIS_URL) {
    await startReports({
        program: 'render',
        redisAddress: REDIS_URL,
        start: init,
    });
    await followMemory('render', REDIS_URL);
}
