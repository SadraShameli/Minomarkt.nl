import { Badge, Button, Input, Label, Text, Textarea } from '@medusajs/ui';
import { LONGEST_NOTE } from '@minomarkt/shared/shapes/basics';
import { ActorKind } from '@minomarkt/shared/values/people';
import { useQuery } from '@tanstack/react-query';
import { type FormEvent, useId, useState } from 'react';
import { useTranslation } from 'react-i18next';

import {
    CUSTOMERS_KEY,
    findPeople,
    type FoundPerson,
} from '../../../lib/customers/api.ts';
import { ContactFields, type ContactTexts } from '../contact-fields.tsx';

const FEWEST_LETTERS = 2;

export interface CustomerDraft {
    readonly customerId: string | null;
    readonly note: string;
    readonly texts: ContactTexts;
}

interface CustomerProps {
    readonly customer: CustomerDraft;
    readonly onChange: (customer: CustomerDraft) => void;
}

function nameOf({ contact: { firstName, lastName } }: FoundPerson): string {
    return `${firstName} ${lastName}`.trim();
}

function Search({
    onChoose,
}: {
    readonly onChoose: (person: FoundPerson) => void;
}) {
    const id = useId();
    const [typed, setTyped] = useState('');
    const [words, setWords] = useState('');
    const { t } = useTranslation('orders');
    const { data, isError, isFetching } = useQuery({
        enabled: words !== '',
        gcTime: 0,
        queryFn: () => findPeople(words),
        queryKey: [...CUSTOMERS_KEY, 'find', words],
    });

    function search(event: FormEvent): void {
        event.preventDefault();
        setWords(typed.trim());
    }

    return (
        <div className="flex flex-col gap-y-3">
            <form
                className="flex items-end gap-x-2"
                onSubmit={search}
                role="search"
            >
                <div className="flex flex-1 flex-col gap-y-2">
                    <Label htmlFor={id} size="small" weight="plus">
                        {t('entry.searchField')}
                    </Label>
                    <Input
                        autoComplete="off"
                        id={id}
                        onChange={({ target }) => setTyped(target.value)}
                        type="search"
                        value={typed}
                    />
                </div>
                <Button
                    disabled={typed.trim().length < FEWEST_LETTERS}
                    isLoading={isFetching}
                    type="submit"
                    variant="secondary"
                >
                    {t('entry.search')}
                </Button>
            </form>
            <div aria-live="polite">
                {isError && <Text size="small">{t('faults.list')}</Text>}
                {data?.length === 0 && (
                    <Text size="small">{t('entry.noPeople')}</Text>
                )}
                {data !== undefined && data.length > 0 && (
                    <ul className="flex flex-col gap-y-2">
                        {data.map((person) => (
                            <li
                                key={`${person.customerId}:${person.guestKey}`}
                            >
                                <Button
                                    className="w-full justify-start"
                                    onClick={() => {
                                        setWords('');
                                        onChoose(person);
                                    }}
                                    size="small"
                                    type="button"
                                    variant="transparent"
                                >
                                    {[
                                        nameOf(person),
                                        person.contact.phone,
                                        person.contact.email,
                                    ]
                                        .filter(Boolean)
                                        .join(' · ')}
                                    {person.kind === ActorKind.Customer && (
                                        <Badge size="2xsmall">
                                            {t('entry.account')}
                                        </Badge>
                                    )}
                                </Button>
                            </li>
                        ))}
                    </ul>
                )}
            </div>
        </div>
    );
}

export function Customer({ customer, onChange }: CustomerProps) {
    const id = useId();
    const { t } = useTranslation('orders');
    const { customerId, note, texts } = customer;
    return (
        <div className="flex flex-col gap-y-4">
            <Search
                onChoose={({ contact, customerId: found, kind }) =>
                    onChange({
                        ...customer,
                        customerId: kind === ActorKind.Customer ? found : null,
                        texts: { ...contact, email: contact.email ?? '' },
                    })
                }
            />
            {customerId !== null && (
                <div className="flex flex-wrap items-center gap-2">
                    <Text size="small" weight="plus">
                        {t('entry.chosen', {
                            name: `${texts.firstName} ${texts.lastName}`.trim(),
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
