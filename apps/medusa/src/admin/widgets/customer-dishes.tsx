import { defineWidgetConfig } from '@medusajs/admin-sdk';
import type {
    AdminCustomer,
    DetailWidgetProps,
} from '@medusajs/framework/types';
import { Text } from '@medusajs/ui';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

import { Line, PersonBlock } from '~/admin/components/customers/block';

export default function CustomerDishes({
    data: { id },
}: DetailWidgetProps<AdminCustomer>) {
    const { t } = useTranslation('customers');
    return (
        <PersonBlock person={id} title={t('dishes.title')}>
            {({ account }) =>
                account === null || account.savedDishes.length === 0 ? (
                    <Line>{t('dishes.empty')}</Line>
                ) : (
                    <ul className="divide-y">
                        {account.savedDishes.map((dish) => (
                            <li className="px-6 py-4" key={dish.id}>
                                <Text asChild size="small">
                                    <Link to={`/products/${dish.id}`}>
                                        {dish.name}
                                    </Link>
                                </Text>
                            </li>
                        ))}
                    </ul>
                )
            }
        </PersonBlock>
    );
}

export const config = defineWidgetConfig({
    id: 'customer-dishes',
    zone: 'customer.details',
});
