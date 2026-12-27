import { ConsentKind } from '@minomarkt/shared/values/people';
import type { init } from '@sentry/nextjs';

import { beforeStatisticsStop, whenAllowed } from '~/features/consent/consent';
import { isPrivateAddress } from '~/features/measuring/private-address';

import type { makeReplay } from './replay';

type Client = NonNullable<ReturnType<typeof init>>;

let replay: null | ReturnType<typeof makeReplay> = null;
let mayRecord = false;

function isWanted(): boolean {
    return mayRecord;
}

async function start(client: Pick<Client, 'addIntegration'>): Promise<void> {
    mayRecord = true;
    const { makeReplay } = await import('./replay');
    if (isWanted()) {
        replay = makeReplay();
        client.addIntegration(replay);
    }
}

function stop(): void {
    mayRecord = false;
    void replay?.stop({ flush: false });
}

export function recordWhenAllowed(
    client: Pick<Client, 'addIntegration'>,
): void {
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
