import type { SubscriberArgs, SubscriberConfig } from '@medusajs/framework';
import type { MedusaContainer } from '@medusajs/framework/types';
import { withoutCaller } from '@minomarkt/observability/caller';
import { captureError } from '@minomarkt/observability/logger';
import {
    SHOP_EVENT_CONTENT,
    type ShopEvent,
    type ShopEventContent,
} from '@minomarkt/shared/events';

import { readProblem } from './problem';

type HeardEvent<Event extends string> = Event extends ShopEvent
    ? { event: Event; content: ShopEventContent<Event> }
    : { event: Event; content: unknown };

export type Heard<Event extends string> = HeardEvent<Event> & {
    scope: MedusaContainer;
};

export type Listener = {
    (args: SubscriberArgs): Promise<void>;
    readonly config: SubscriberConfig;
};

interface AnyHeard {
    readonly content: unknown;
    readonly event: string;
    readonly scope: MedusaContainer;
}

function isAbout<Event extends string>(
    heard: AnyHeard,
    events: readonly string[],
): heard is AnyHeard & Heard<Event> {
    return events.includes(heard.event);
}

function isShopEvent(event: string): event is ShopEvent {
    return Object.hasOwn(SHOP_EVENT_CONTENT, event);
}

function readContent(event: string, data: unknown): unknown {
    return isShopEvent(event) ? SHOP_EVENT_CONTENT[event].parse(data) : data;
}

export function listen<const Event extends string>(
    event: Event | readonly Event[],
    name: string,
    handler: (heard: Heard<Event>) => Promise<void>,
): Listener {
    const events: string[] = typeof event === 'string' ? [event] : [...event];

    async function hear(args: SubscriberArgs): Promise<void> {
        const { data, name: happened } = args.event;
        const heard: AnyHeard = {
            content: readContent(happened, data),
            event: happened,
            scope: args.container,
        };
        if (!isAbout<Event>(heard, events)) {
            throw new Error(`${name} does not listen to ${happened}`);
        }
        await handler(heard);
    }

    async function hearAndReport(args: SubscriberArgs): Promise<void> {
        try {
            await hear(args);
        } catch (error) {
            if (readProblem(error) === null) {
                captureError(error, { tag: `listener ${name}` });
            }
            throw error;
        }
    }

    function listener(args: SubscriberArgs): Promise<void> {
        return withoutCaller(() => hearAndReport(args));
    }

    Object.defineProperty(listener, 'name', { value: name });
    return Object.assign(listener, { config: { event: events } });
}
