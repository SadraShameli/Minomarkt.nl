import { defineWidgetConfig } from '@medusajs/admin-sdk';
import type {
    AdminCustomer,
    DetailWidgetProps,
} from '@medusajs/framework/types';

import { PersonContact } from '~/admin/components/customers/person-contact';

export default function CustomerContact({
    data: { id },
}: DetailWidgetProps<AdminCustomer>) {
    return <PersonContact person={id} />;
}

export const config = defineWidgetConfig({
    id: 'customer-contact',
    zone: 'customer.details',
});
