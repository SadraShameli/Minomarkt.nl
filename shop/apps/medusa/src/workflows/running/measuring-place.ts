import type { MeasuringPlace } from '@minomarkt/observing/measuring';

import { readEnvironment } from '../../environment.ts';

export function readMeasuringPlace(): MeasuringPlace | null {
    const { MEASUREMENTS_FOLDER, REDIS_URL } = readEnvironment();
    return MEASUREMENTS_FOLDER === undefined
        ? null
        : { folder: MEASUREMENTS_FOLDER, redis: REDIS_URL };
}
