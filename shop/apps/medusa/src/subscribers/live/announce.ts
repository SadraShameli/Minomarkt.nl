import { ShopEvent } from '@minomarkt/shared/events';

import { type Heard, listen } from '~/lib/listen';
import { type LiveChange, LiveKind } from '~/lib/live-change';
import { announce } from '~/workflows/live/announce';

const SHOWN_EVENTS = [
    ShopEvent.OrderReceived,
    ShopEvent.OrderWaiting,
    ShopEvent.OrderChanged,
    ShopEvent.OrderPickedUp,
    ShopEvent.OrderEnded,
    ShopEvent.RefundChanged,
    ShopEvent.SettingsChanged,
    ShopEvent.RequestReceived,
    ShopEvent.ReviewReceived,
] as const;

type ShownEvent = (typeof SHOWN_EVENTS)[number];

function changeOf(heard: Heard<ShownEvent>): LiveChange {
    switch (heard.event) {
        case ShopEvent.OrderReceived:
        case ShopEvent.OrderWaiting:
        case ShopEvent.OrderChanged:
        case ShopEvent.OrderPickedUp:
        case ShopEvent.OrderEnded: {
            return { ids: [heard.content.orderId], kind: LiveKind.Order };
        }
        case ShopEvent.RefundChanged: {
            const { orderId, refundId } = heard.content;
            return { ids: [orderId, refundId], kind: LiveKind.Refund };
        }
        case ShopEvent.SettingsChanged: {
            return { ids: [heard.content.group], kind: LiveKind.Settings };
        }
        case ShopEvent.RequestReceived: {
            return { ids: [heard.content.requestId], kind: LiveKind.Request };
        }
        case ShopEvent.ReviewReceived: {
            return { ids: [heard.content.reviewId], kind: LiveKind.Review };
        }
    }
}

const listener = listen(
    SHOWN_EVENTS,
    'live/announce',
    async (heard) => {
        await announce(heard.scope).run({ input: changeOf(heard) });
    },
    { foundBy: { none: 'open pages ask again every 10 seconds' } },
);

export default listener;

export const config = listener.config;
