import { readMode } from '@minomarkt/shared/mode';

import { readRelease } from '~/environment';
import { withRedis } from '~/lib/redis';

export const WORKER_STATE = 'state:worker';

const KEEP_SECONDS = 3 * 60;

export const config = {
    name: 'worker-state',
    schedule: '* * * * *',
};

export default async function writeWorkerState(): Promise<void> {
    const state = JSON.stringify({
        commit: readRelease(),
        mode: readMode(),
    });
    await withRedis((redis) =>
        redis.set(WORKER_STATE, state, 'EX', KEEP_SECONDS),
    );
}
