import { ConsentKind } from '@minomarkt/shared/values/people';
import type { getClient } from '@sentry/nextjs';

import { beforeStatisticsStop, whenAllowed } from '~/features/consent/consent';
import { isPrivateAddress } from '~/features/measuring/private-address';

import type { makeReplay } from './replay';

export type RecordedClient = Pick<
    NonNullable<ReturnType<typeof getClient>>,
    'addIntegration' | 'getOptions'
>;

const ONLY_AFTER_AN_ERROR = {
    replaysOnErrorSampleRate: 1,
    replaysSessionSampleRate: 0,
} as const;

let replay: null | ReturnType<typeof makeReplay> = null;
let mayRecord = false;

function isWanted(): boolean {
    return mayRecord;
}

async function start(client: RecordedClient): Promise<void> {
    mayRecord = true;
    const { makeReplay } = await import('./replay');
    if (isWanted()) {
        replay = makeReplay();
        Object.assign(client.getOptions(), ONLY_AFTER_AN_ERROR);
        client.addIntegration(replay);
    }
}

function stop(): void {
    mayRecord = false;
    void replay?.stop({ flush: false });
}

export function recordWhenAllowed(client: RecordedClient): void {
    whenAllowed(ConsentKind.Statistics, () => {
        if (!isPrivateAddress(window.location.href)) {
            void start(client);
        }
    });
    beforeStatisticsStop(stop);
}

export function stopBeforePrivatePage(address: string): void {
    if (isPrivateAddress(new URL(address, window.location.href).href)) {
        stop();
    }
}
