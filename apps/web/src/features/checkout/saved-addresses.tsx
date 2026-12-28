'use client';

import type { Id } from '@minomarkt/shared/shapes/basics';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import {
    FieldChoice,
    FieldLegend,
    FieldSet,
    FieldTitle,
} from '~/components/ui/field';
import { RadioGroup, RadioGroupItem } from '~/components/ui/radio-group';

import {
    type Collector,
    isSameCollector,
    NOBODY,
    type SavedAddress,
} from './start-contact';

const OTHER = 'ander-adres';
const LEGEND_ID = 'opgeslagen-adressen';

export function SavedAddresses({
    addresses,
    filledIn,
    onChoose,
}: {
    readonly addresses: readonly SavedAddress[];
    readonly filledIn: Collector;
    readonly onChoose: (collector: Collector) => void;
}) {
    const t = useTranslations('checkout.details');
    const [pressed, setPressed] = useState<Id | null>(null);
    const same = addresses.filter((address) =>
        isSameCollector(address, filledIn),
    );
    const chosen = same.find(({ id }) => id === pressed) ?? same[0];

    return (
        <FieldSet className="mb-space-20-24">
            <FieldLegend id={LEGEND_ID} variant="label">
                {t('addresses')}
            </FieldLegend>
            <RadioGroup
                aria-labelledby={LEGEND_ID}
                className="desktop:grid-cols-[repeat(auto-fit,minmax(210px,1fr))]"
                onValueChange={(id: Id) => {
                    const { firstName, lastName, phone } =
                        addresses.find((address) => address.id === id) ??
                        NOBODY;
                    setPressed(id);
                    onChoose({ firstName, lastName, phone });
                }}
                value={chosen?.id ?? OTHER}
            >
                {addresses.map(({ id, lines, title }) => (
                    <FieldChoice className="content-start" key={id}>
                        <RadioGroupItem
                            aria-label={[title, ...lines].join(', ')}
                            value={id}
                        />
                        <FieldTitle>{title}</FieldTitle>
                        {lines.length > 0 && (
                            <span className="col-span-2 col-start-2 grid text-16-17">
                                {lines.map((line) => (
                                    <span key={line}>{line}</span>
                                ))}
                            </span>
                        )}
                    </FieldChoice>
                ))}
                <FieldChoice className="content-start">
                    <RadioGroupItem
                        aria-label={t('otherAddress')}
                        value={OTHER}
                    />
                    <FieldTitle>{t('otherAddress')}</FieldTitle>
                </FieldChoice>
            </RadioGroup>
        </FieldSet>
    );
}
