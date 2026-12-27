import { Container } from '@medusajs/ui';
import type { AddressKind } from '@minomarkt/shared/values/catalogue';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';

import { readFromShop } from '~/admin/components/access/read-shop';
import { TextField } from '~/admin/components/fields';
import { NotRead } from '~/admin/components/not-read';
import type { LocalAddressesForOwner } from '~/workflows/catalogue/read/read-local-addresses';

import { CATALOGUE_KEY, useCatalogueSave } from './catalogue-client';
import { FormSection } from './form-section';

const address = z.string().nullable();

const Addresses: z.ZodType<LocalAddressesForOwner> = z.object({
    addresses: z.object({
        ar: address,
        de: address,
        en: address,
        fa: address,
        pl: address,
        tr: address,
        uk: address,
    }),
});

const FIELDS = ['en', 'de', 'tr', 'ar', 'fa', 'pl', 'uk'] as const;

export function LocalAddresses({
    id,
    kind,
}: {
    readonly id: string;
    readonly kind: AddressKind;
}) {
    const place = `/admin/shop/local-addresses/${kind}/${id}` as const;
    const { t } = useTranslation('catalogue');
    const { isSaving, save } = useCatalogueSave();
    const query = useQuery({
        queryFn: () => readFromShop(place, Addresses),
        queryKey: [...CATALOGUE_KEY, 'local-addresses', kind, id],
    });
    const { data } = query;
    if (data === undefined) {
        return (
            <Container>
                <NotRead query={query} />
            </Container>
        );
    }
    return (
        <FormSection
            explanation={t('localAddresses.explanation')}
            isSaving={isSaving}
            onSave={(typed) =>
                save({ address: place, body: typed, title: t('form.sure') })
            }
            title={t('localAddresses.title')}
            values={{ addresses: data.addresses }}
        >
            {FIELDS.map((locale) => (
                <TextField key={locale} name={`addresses.${locale}`} />
            ))}
        </FormSection>
    );
}
