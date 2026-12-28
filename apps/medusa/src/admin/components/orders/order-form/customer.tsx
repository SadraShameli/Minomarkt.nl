import { Button, Label, Text, Textarea } from '@medusajs/ui';
import { fromPerson } from '@minomarkt/emails/lib/dutch';
import { LONGEST_NOTE } from '@minomarkt/shared/values/lengths';
import { ActorKind } from '@minomarkt/shared/values/people';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { PersonSearch } from '~/admin/components/customers/person-search';
import {
    ContactFields,
    type ContactTexts,
} from '~/admin/components/orders/contact-fields';
import type { FoundPerson } from '~/admin/lib/customers/api';

export interface CustomerDraft {
    readonly customerId: string | null;
    readonly note: string;
    readonly texts: ContactTexts;
}

interface CustomerProps {
    readonly customer: CustomerDraft;
    readonly onChange: (customer: CustomerDraft) => void;
}

export function Customer({ customer, onChange }: CustomerProps) {
    const id = useId();
    const { t } = useTranslation('orders');
    const [words, setWords] = useState('');
    const { customerId, note, texts } = customer;

    function choose({ contact, customerId: found, kind }: FoundPerson): void {
        setWords('');
        onChange({
            ...customer,
            customerId: kind === ActorKind.Customer ? found : null,
            texts: { ...contact, email: contact.email ?? '' },
        });
    }

    return (
        <div className="flex flex-col gap-y-4">
            <div className="-mx-6 -mt-4">
                <PersonSearch
                    onChoose={choose}
                    onSearch={setWords}
                    words={words}
                />
            </div>
            {customerId !== null && (
                <div className="flex flex-wrap items-center gap-2">
                    <Text size="small" weight="plus">
                        {t('entry.chosen', {
                            name: fromPerson(
                                `${texts.firstName} ${texts.lastName}`.trim(),
                            ),
                        })}
                    </Text>
                    <Button
                        onClick={() =>
                            onChange({ ...customer, customerId: null })
                        }
                        size="small"
                        type="button"
                        variant="transparent"
                    >
                        {t('entry.guest')}
                    </Button>
                </div>
            )}
            <ContactFields
                onChange={(after) => onChange({ ...customer, texts: after })}
                texts={texts}
            />
            <div className="flex flex-col gap-y-2">
                <Label htmlFor={id} size="small" weight="plus">
                    {t('entry.note')}
                </Label>
                <Textarea
                    id={id}
                    maxLength={LONGEST_NOTE}
                    onChange={({ target }) =>
                        onChange({ ...customer, note: target.value })
                    }
                    value={note}
                />
            </div>
        </div>
    );
}
