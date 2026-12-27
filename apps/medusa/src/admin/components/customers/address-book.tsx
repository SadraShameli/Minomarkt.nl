import { Badge, Button, Heading, Text } from '@medusajs/ui';
import { fromPerson } from '@minomarkt/emails/lib/dutch';
import { useTranslation } from 'react-i18next';

import { OwnerOnly } from '~/admin/components/access/owner-only';
import {
    type BookedAddress,
    CUSTOMER_ADDRESSES,
} from '~/admin/lib/customers/api';
import { CorrectionWork } from '~/workflows/customers/correction-input';

import { Line } from './block';
import { CorrectionDrawer } from './correction-drawer';
import { useCorrection } from './use-correction';

const EMPTY = {
    address_name: '',
    first_name: '',
    last_name: '',
    company: '',
    postal_code: '',
    address_1: '',
    address_2: '',
    city: '',
    phone: '',
};

function textsOf(address: BookedAddress): typeof EMPTY {
    return {
        address_name: address.address_name,
        first_name: address.first_name,
        last_name: address.last_name,
        company: address.company,
        postal_code: address.postal_code,
        address_1: address.address_1,
        address_2: address.address_2,
        city: address.city,
        phone: address.phone,
    };
}

function AddressActions({
    address,
    customerId,
}: {
    readonly address: BookedAddress;
    readonly customerId: string;
}) {
    const { t } = useTranslation('customers');
    const { correct, isRunning } = useCorrection();
    const place = CUSTOMER_ADDRESSES.customer(customerId);
    const seen = { addressId: address.id, seen: address.savedState };
    return (
        <div className="flex flex-wrap gap-2">
            <CorrectionDrawer
                initial={textsOf(address)}
                key={JSON.stringify(address)}
                send={(values) => ({
                    address: place,
                    body: {
                        ...seen,
                        address: {
                            ...values,
                            is_default_shipping: address.isDefault,
                        },
                        work: CorrectionWork.Address,
                    },
                })}
                title={t('account.address.change')}
            >
                <Button size="small" variant="secondary">
                    {t('account.address.change')}
                </Button>
            </CorrectionDrawer>
            {!address.isDefault && (
                <Button
                    isLoading={isRunning}
                    onClick={() =>
                        void correct({
                            address: place,
                            body: {
                                ...seen,
                                address: {
                                    ...textsOf(address),
                                    is_default_shipping: true,
                                },
                                work: CorrectionWork.Address,
                            },
                            title: t('account.address.makeDefault'),
                        })
                    }
                    size="small"
                    variant="secondary"
                >
                    {t('account.address.makeDefault')}
                </Button>
            )}
            <Button
                isLoading={isRunning}
                onClick={() =>
                    void correct({
                        address: place,
                        body: { ...seen, work: CorrectionWork.RemoveAddress },
                        title: t('account.address.remove'),
                    })
                }
                size="small"
                variant="secondary"
            >
                {t('account.address.remove')}
            </Button>
        </div>
    );
}

export function AddressBook({
    addresses,
    customerId,
}: {
    readonly addresses: readonly BookedAddress[];
    readonly customerId: string;
}) {
    const { t } = useTranslation('customers');
    return (
        <section>
            <div className="flex items-center justify-between gap-x-4 px-6 py-4">
                <Heading level="h3">{t('account.address.title')}</Heading>
                <OwnerOnly>
                    <CorrectionDrawer
                        initial={EMPTY}
                        key={addresses.length}
                        send={(values) => ({
                            address: CUSTOMER_ADDRESSES.customer(customerId),
                            body: {
                                address: {
                                    ...values,
                                    is_default_shipping: false,
                                },
                                addressId: null,
                                seen: null,
                                work: CorrectionWork.Address,
                            },
                        })}
                        title={t('account.address.add')}
                    >
                        <Button size="small" variant="secondary">
                            {t('account.address.add')}
                        </Button>
                    </CorrectionDrawer>
                </OwnerOnly>
            </div>
            {addresses.length === 0 ? (
                <Line>{t('account.address.empty')}</Line>
            ) : (
                <ul className="divide-y">
                    {addresses.map((address) => (
                        <li
                            className="flex flex-col gap-y-2 px-6 py-4"
                            key={address.id}
                        >
                            <div className="flex items-center gap-x-2">
                                <Text size="small" weight="plus">
                                    <bdi>
                                        {address.address_name ||
                                            t('account.address.noName')}
                                    </bdi>
                                </Text>
                                {address.isDefault && (
                                    <Badge size="2xsmall">
                                        {t('account.address.default')}
                                    </Badge>
                                )}
                            </div>
                            <Text size="small">
                                {[
                                    `${address.first_name} ${address.last_name}`.trim(),
                                    address.company,
                                    `${address.address_1} ${address.address_2}`.trim(),
                                    `${address.postal_code} ${address.city}`.trim(),
                                    address.phone,
                                ]
                                    .filter(Boolean)
                                    .map(fromPerson)
                                    .join(', ')}
                            </Text>
                            <OwnerOnly>
                                <AddressActions
                                    address={address}
                                    customerId={customerId}
                                />
                            </OwnerOnly>
                        </li>
                    ))}
                </ul>
            )}
        </section>
    );
}
