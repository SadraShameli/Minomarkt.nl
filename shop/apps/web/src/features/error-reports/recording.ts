import { cleanAddress } from '@minomarkt/observing/clean';
import {
    addEventProcessor,
    type Event,
    replayIntegration,
} from '@sentry/nextjs';

type Replay = ReturnType<typeof replayIntegration>;

const HIDDEN_ATTRIBUTES = [
    'alt',
    'aria-label',
    'href',
    'placeholder',
    'title',
];

export function cleanRecording(event: Event): Event {
    if (event.type !== 'replay_event') {
        return event;
    }
    const addresses: unknown = Reflect.get(event, 'urls');
    const urls = Array.isArray(addresses)
        ? addresses.map((address) => cleanAddress(String(address)))
        : [];
    return Object.assign(
        { ...event, request: undefined, user: undefined },
        { urls },
    );
}

export class Recording {
    readonly #add: (integration: Replay) => void;
    #replay: Replay | null = null;

    constructor(add: (integration: Replay) => void) {
        this.#add = add;
    }

    start(): void {
        if (this.#replay !== null) {
            return;
        }
        addEventProcessor(cleanRecording);
        this.#replay = replayIntegration({
            beforeAddRecordingEvent: () => null,
            blockAllMedia: true,
            maskAllInputs: true,
            maskAllText: true,
            maskAttributes: HIDDEN_ATTRIBUTES,
            networkDetailAllowUrls: [],
        });
        this.#add(this.#replay);
    }

    stop(): void {
        void this.#replay?.stop({ flush: false });
    }
}
