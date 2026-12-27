import { ShopEvent } from '@minomarkt/shared/events';

import { listen } from '~/lib/listen';
import {
    mailReceipt,
    makeRefundReceipt,
} from '~/workflows/documents/receipt-mail';
import {
    cancelJobsOfOrder,
    cancelUnprinted,
    stopChangedJobs,
} from '~/workflows/printing/handle-print-job';
import { printFirst } from '~/workflows/printing/print-receipt';

const listener = listen(
    [
        ShopEvent.OrderReceived,
        ShopEvent.OrderChanged,
        ShopEvent.OrderPickedUp,
        ShopEvent.OrderEnded,
        ShopEvent.RefundChanged,
    ],
    'printing',
    async ({ content, event, scope }) => {
        const { orderId } = content;
        switch (event) {
            case ShopEvent.OrderReceived: {
                await printFirst(scope, orderId);
                break;
            }
            case ShopEvent.OrderChanged: {
                await stopChangedJobs(scope, orderId);
                break;
            }
            case ShopEvent.OrderPickedUp: {
                await cancelUnprinted(scope, orderId);
                await mailReceipt(scope, orderId);
                break;
            }
            case ShopEvent.OrderEnded: {
                await cancelJobsOfOrder(scope, orderId);
                break;
            }
            case ShopEvent.RefundChanged: {
                await makeRefundReceipt(scope, orderId, content.refundId);
                break;
            }
        }
    },
);

export default listener;

export const config = listener.config;
