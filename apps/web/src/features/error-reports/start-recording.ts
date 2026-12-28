import { onDemand } from '~/lib/on-demand';

import type { RecordedClient } from './recording';

const recording = onDemand(() => import('./recording'));
let goingTo: string | null = null;

async function start(client: RecordedClient, address: string): Promise<void> {
    const { recordWhenAllowed, stopBeforePrivatePage } = await recording.load();
    recordWhenAllowed(client);
    stopBeforePrivatePage(goingTo ?? address);
}

export function startRecording(client: RecordedClient, address: string): void {
    start(client, address).catch(reportError);
}

export function noteTransition(address: string): void {
    goingTo = address;
    recording.read()?.stopBeforePrivatePage(address);
}
