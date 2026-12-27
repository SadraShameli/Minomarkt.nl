import { Button } from '@medusajs/ui';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

import { Line, PersonBlock } from '../../../components/customers/block.tsx';
import { PersonContact } from '../../../components/customers/person-contact.tsx';
import { PersonOrders } from '../../../components/customers/person-orders.tsx';
import { GuestData } from './data.tsx';

export function GuestPage({
    onBack,
    onErased,
    person,
}: {
    readonly onBack: () => void;
    readonly onErased: () => void;
    readonly person: string;
}) {
    const { t } = useTranslation('customers');
    return (
        <div className="flex flex-col gap-y-3">
            <div>
                <Button onClick={onBack} size="small" variant="secondary">
                    {t('people.back')}
                </Button>
            </div>
            <PersonContact person={person}>
                {({ customerId }) =>
                    customerId !== null && (
                        <div className="px-6 py-4">
                            <Button asChild size="small" variant="secondary">
                                <Link
                                    to={`/customers/${encodeURIComponent(customerId)}`}
                                >
                                    {t('people.shopPage')}
                                </Link>
                            </Button>
                        </div>
                    )
                }
            </PersonContact>
            <PersonOrders person={person} />
            <PersonBlock person={person} title={t('data.title')}>
                {({ person: { contact } }) => {
                    const known = contact.email ?? contact.phone;
                    return known === '' ? (
                        <Line>{t('data.noContact')}</Line>
                    ) : (
                        <GuestData contact={known} onDone={onErased} />
                    );
                }}
            </PersonBlock>
        </div>
    );
}
