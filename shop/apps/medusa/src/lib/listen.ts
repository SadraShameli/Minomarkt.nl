import type { SubscriberArgs, SubscriberConfig } from '@medusajs/framework';
import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import {
    SHOP_EVENT_CONTENT,
    type ShopEvent,
    type ShopEventContent,
} from '@minomarkt/shared/events';

export const FinderJob = {
    BackupCheck: 'backup-check',
    ExpirePoints: 'expire-points',
    GoogleMenu: 'google-menu',
    Invitations: 'invitations',
    Messages: 'messages',
    MissingDocuments: 'missing-documents',
    MovedAddresses: 'moved-addresses',
    Offers: 'offers',
    OrderAccounts: 'order-accounts',
    OrderAlerts: 'order-alerts',
    OutsideCopies: 'outside-copies',
    PrivacyRequests: 'privacy-requests',
    RefreshSearch: 'refresh-search',
    Reminders: 'reminders',
    ReviewRequests: 'review-requests',
    SyncPayments: 'sync-payments',
} as const;

export type FinderJob = (typeof FinderJob)[keyof typeof FinderJob];

export type FoundBy = FinderJob | { readonly none: string };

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

function isShopEvent(event: string): event is ShopEvent {
    return Object.hasOwn(SHOP_EVENT_CONTENT, event);
}

function readContent(event: string, data: unknown): unknown {
    return isShopEvent(event) ? SHOP_EVENT_CONTENT[event].parse(data) : data;
}

function describeNet(foundBy: FoundBy): string {
    return typeof foundBy === 'string'
        ? `The job ${foundBy} finds this work again`
        : `No job finds this work again: ${foundBy.none}`;
}

export function listen<const Event extends string>(
    event: Event | readonly Event[],
    name: string,
    handler: (heard: Heard<Event>) => Promise<void>,
    { foundBy }: { foundBy: FoundBy },
): Listener {
    async function listener(args: SubscriberArgs): Promise<void> {
        const scope = args.container;
        const heard = args.event.name;
        try {
            const content = readContent(heard, args.event.data);
            await handler({ event: heard, content, scope } as Heard<Event>);
        } catch (error) {
            scope
                .resolve(ContainerRegistrationKeys.LOGGER)
                .error(
                    `${name} failed at ${heard}. ${describeNet(foundBy)}`,
                );
            throw error;
        }
    }
    const events: string[] = typeof event === 'string' ? [event] : [...event];
    Object.defineProperty(listener, 'name', { value: name });
    return Object.assign(listener, { config: { event: events } });
}
