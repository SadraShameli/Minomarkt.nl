import { startReports } from '@minomarkt/observing/sentry';
import { init } from '@sentry/bun';

const { REDIS_URL, SHOP_PROGRAM } = process.env;

if (REDIS_URL && SHOP_PROGRAM) {
    await startReports({
        program: SHOP_PROGRAM,
        redisAddress: REDIS_URL,
        start: init,
    });
}
