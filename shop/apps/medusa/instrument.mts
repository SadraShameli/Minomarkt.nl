import { followMeasuring } from '@minomarkt/observing/measuring';
import { followMemory } from '@minomarkt/observing/memory';
import { startReports } from '@minomarkt/observing/sentry';
import { init } from '@sentry/bun';

const { MEASUREMENTS_FOLDER, REDIS_URL, SHOP_PROGRAM } = process.env;

if (REDIS_URL && SHOP_PROGRAM) {
    await startReports({
        program: SHOP_PROGRAM,
        redisAddress: REDIS_URL,
        start: init,
    });
    await followMemory(SHOP_PROGRAM, REDIS_URL);
    if (MEASUREMENTS_FOLDER) {
        await followMeasuring({
            folder: MEASUREMENTS_FOLDER,
            redis: REDIS_URL,
        });
    }
}
