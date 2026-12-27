import { readMode } from '@minomarkt/shared/mode';

import { readCommit } from '../environment';
import { withRedis } from '../lib/redis';
import { writeErrorSettings } from '../workflows/running/write-error-settings';

export const WORKER_STATE = 'state:worker';

const KEEP_SECONDS = 3 * 60;

export const config = {
    name: 'worker-state',
    schedule: '* * * * *',
};

export default async function writeWorkerState(): Promise<void> {
    const state = JSON.stringify({
        commit: readCommit(),
        mode: readMode(),
    });
    await withRedis((redis) =>
        redis.set(WORKER_STATE, state, 'EX', KEEP_SECONDS),
    );
    await writeErrorSettings();
}
