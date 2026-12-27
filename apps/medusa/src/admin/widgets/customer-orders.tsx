import { defineWidgetConfig } from '@medusajs/admin-sdk';
import type {
    AdminCustomer,
    DetailWidgetProps,
} from '@medusajs/framework/types';

import { PersonOrders } from '~/admin/components/customers/person-orders';

export default function CustomerOrders({
    data: { id },
}: DetailWidgetProps<AdminCustomer>) {
    return <PersonOrders person={id} />;
}

export const config = defineWidgetConfig({
    id: 'customer-orders',
    zone: 'customer.details',
});
