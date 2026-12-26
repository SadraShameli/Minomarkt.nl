import { defineWidgetConfig } from '@medusajs/admin-sdk';
import type {
    AdminOrder,
    DetailWidgetProps,
} from '@medusajs/framework/types';

import { OrderMessages } from '../components/order-messages.tsx';

export default function OrderMessagesPlace({
    data: { id },
}: DetailWidgetProps<AdminOrder>) {
    return <OrderMessages orderId={id} />;
}

export const config = defineWidgetConfig({
    id: 'order-messages-place',
    zone: 'order.details',
});
