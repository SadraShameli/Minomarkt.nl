import { Container, Text } from '@medusajs/ui';
import { type ReactNode, useEffect } from 'react';
import { useTranslation } from 'react-i18next';

import { askShop } from '~/admin/components/access/ask-shop';
import { OwnerOnly } from '~/admin/components/access/owner-only';

interface OwnerPageProps {
    readonly address: `/admin/shop/${string}`;
    readonly children: ReactNode;
}

function Refused({ address }: Pick<OwnerPageProps, 'address'>) {
    const { t } = useTranslation('settings');

    useEffect(() => {
        void askShop(address).catch(() => undefined);
    }, [address]);

    return (
        <Container>
            <Text>{t('page.ownerOnly')}</Text>
        </Container>
    );
}

export function OwnerPage({ address, children }: OwnerPageProps) {
    return (
        <OwnerOnly instead={<Refused address={address} />}>
            {children}
        </OwnerOnly>
    );
}
