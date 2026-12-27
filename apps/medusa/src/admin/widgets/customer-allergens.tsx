import { defineWidgetConfig } from '@medusajs/admin-sdk';
import type {
    AdminCustomer,
    DetailWidgetProps,
} from '@medusajs/framework/types';
import { dateText } from '@minomarkt/emails/lib/dutch';
import { useTranslation } from 'react-i18next';

import { Line, PersonBlock, Row } from '../components/customers/block.tsx';

export default function CustomerAllergens({
    data: { id },
}: DetailWidgetProps<AdminCustomer>) {
    const { t } = useTranslation('customers');
    return (
        <PersonBlock person={id} title={t('allergens.title')}>
            {({ account }) =>
                account === null || account.allergens.names.length === 0 ? (
                    <Line>{t('allergens.empty')}</Line>
                ) : (
                    <dl className="divide-y">
                        <Row label={t('allergens.avoids')}>
                            {account.allergens.names.join(', ')}
                        </Row>
                        {account.allergens.agreedAt && (
                            <Row label={t('allergens.agreed')}>
                                {dateText(account.allergens.agreedAt)}
                            </Row>
                        )}
                    </dl>
                )
            }
        </PersonBlock>
    );
}

export const config = defineWidgetConfig({
    id: 'customer-allergens',
    zone: 'customer.details',
});
