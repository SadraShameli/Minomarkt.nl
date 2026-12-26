import { Button } from '@medusajs/ui';
import { useTranslation } from 'react-i18next';

import { CUSTOMER_ADDRESSES } from '../../lib/customers/api.ts';
import { CorrectionDrawer } from './correction-drawer.tsx';

export function ClaimOrderDrawer({
    customerId,
}: {
    readonly customerId: string;
}) {
    const { t } = useTranslation('customers');
    return (
        <CorrectionDrawer
            initial={{ order: '' }}
            send={({ order = '' }) => ({
                address: CUSTOMER_ADDRESSES.orders(customerId),
                body: { order },
            })}
            title={t('account.claim')}
        >
            <Button size="small" variant="secondary">
                {t('account.claim')}
            </Button>
        </CorrectionDrawer>
    );
}
