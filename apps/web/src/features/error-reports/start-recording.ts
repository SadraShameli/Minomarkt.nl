import type { RecordedClient } from './recording';

export interface Recorder {
    readonly recordWhenAllowed: (client: RecordedClient) => void;
    readonly stopBeforePrivatePage: (address: string) => void;
}

interface AskedRecording {
    readonly address: string;
    readonly client: RecordedClient;
}

let asked: AskedRecording | null = null;
let goingTo: null | string = null;
let recorder: null | Recorder = null;

function startWhenConnected(): void {
    if (asked === null || recorder === null) {
        return;
    }
    try {
        recorder.recordWhenAllowed(asked.client);
        recorder.stopBeforePrivatePage(goingTo ?? asked.address);
    } catch (error) {
        reportError(error);
    }
}

export function connectRecorder(ofPage: Recorder): void {
    recorder = ofPage;
    startWhenConnected();
}

export function startRecording(client: RecordedClient, address: string): void {
    asked = { address, client };
    startWhenConnected();
}

export function noteTransition(address: string): void {
    goingTo = address;
    recorder?.stopBeforePrivatePage(address);
}
