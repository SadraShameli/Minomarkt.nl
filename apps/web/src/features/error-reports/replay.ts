import { CHOICES } from '@minomarkt/observability/choices';
import { cleanAddress } from '@minomarkt/observability/scrub';
import {
    addEventProcessor,
    type Event,
    replayIntegration,
} from '@sentry/nextjs';

const HIDDEN_ATTRIBUTES = ['alt', 'aria-label', 'href', 'placeholder', 'title'];

export function cleanRecording(event: Event): Event {
    if (event.type !== 'replay_event') {
        return event;
    }
    const addresses: unknown = Reflect.get(event, 'urls');
    const urls = Array.isArray(addresses)
        ? addresses.map((address) =>
              cleanAddress(String(address), CHOICES.addressWords),
          )
        : [];
    const cleaned = { ...event, urls };
    delete cleaned.request;
    delete cleaned.user;
    return cleaned;
}

export function makeReplay(): ReturnType<typeof replayIntegration> {
    addEventProcessor(cleanRecording);
    return replayIntegration({
        beforeAddRecordingEvent: () => null,
        blockAllMedia: true,
        maskAllInputs: true,
        maskAllText: true,
        maskAttributes: HIDDEN_ATTRIBUTES,
        networkDetailAllowUrls: [],
    });
}
