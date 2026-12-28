import { Badge, Button, Input, Label, Text } from '@medusajs/ui';
import { dateText } from '@minomarkt/shared/format';
import { ActorKind } from '@minomarkt/shared/values/people';
import { useQuery } from '@tanstack/react-query';
import { type SubmitEvent, useId, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { NotRead } from '~/admin/components/not-read';
import {
    CUSTOMERS_KEY,
    findPeople,
    type FoundPerson,
} from '~/admin/lib/customers/api';
import { hideSearchIcon } from '~/admin/lib/search-icon';

import { Line } from './block';

const FEWEST_LETTERS = 2;

interface PersonSearchProps {
    readonly onChoose: (person: FoundPerson) => void;
    readonly onSearch: (words: string) => void;
    readonly words: string;
}

function Result({
    onChoose,
    person,
}: Pick<PersonSearchProps, 'onChoose'> & { readonly person: FoundPerson }) {
    const { t } = useTranslation('customers');
    const { contact, kind, lastOrderAt, orders, sameEmailAsAnother } = person;
    const name = [contact.firstName, contact.lastName]
        .filter(Boolean)
        .join(' ');
    return (
        <li>
            <Button
                className="w-full flex-col items-start gap-y-1 rounded-none px-6 py-4 text-left"
                onClick={() => onChoose(person)}
                type="button"
                variant="transparent"
            >
                <span className="flex flex-wrap items-center gap-2">
                    <Text as="span" size="small" weight="plus">
                        <bdi>{name || t('people.noName')}</bdi>
                    </Text>
                    <Badge size="2xsmall">
                        {t(
                            kind === ActorKind.Customer
                                ? 'people.account'
                                : 'people.guest',
                        )}
                    </Badge>
                    {sameEmailAsAnother && (
                        <Badge size="2xsmall">{t('people.sameEmail')}</Badge>
                    )}
                </span>
                <Text as="span" className="text-ui-fg-subtle" size="small">
                    {[contact.email, contact.phone].filter(Boolean).join(' · ')}
                </Text>
                <Text as="span" className="text-ui-fg-subtle" size="small">
                    {t('people.orders', { count: orders })}
                    {lastOrderAt &&
                        ` · ${t('people.lastOrder', { day: dateText(lastOrderAt) })}`}
                </Text>
            </Button>
        </li>
    );
}

export function PersonSearch({ onChoose, onSearch, words }: PersonSearchProps) {
    const id = useId();
    const { t } = useTranslation('customers');
    const [typed, setTyped] = useState(words);
    const people = useQuery({
        enabled: words !== '',
        gcTime: 0,
        queryFn: () => findPeople(words),
        queryKey: [...CUSTOMERS_KEY, 'find', words],
    });
    const { data, isFetching, refetch } = people;
    const isTooShort = typed.trim().length < FEWEST_LETTERS;

    function search(event: SubmitEvent): void {
        event.preventDefault();
        if (isTooShort) {
            return;
        }
        if (typed.trim() === words) {
            void refetch();
        } else {
            onSearch(typed.trim());
        }
    }

    return (
        <>
            <form
                className="flex flex-col gap-2 px-6 py-4 md:flex-row md:items-end"
                onSubmit={search}
                role="search"
            >
                <div
                    className="flex flex-1 flex-col gap-y-2"
                    ref={hideSearchIcon}
                >
                    <Label htmlFor={id} size="small">
                        {t('people.field')}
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
                    disabled={isTooShort}
                    isLoading={isFetching}
                    type="submit"
                >
                    {t('people.search')}
                </Button>
            </form>
            <div aria-live="polite">
                {people.isError && (
                    <NotRead className="px-6 py-4" query={people} />
                )}
                {data?.length === 0 && <Line>{t('people.none')}</Line>}
                {data && data.length > 0 && (
                    <ul className="divide-y">
                        {data.map((person) => (
                            <Result
                                key={`${person.customerId}:${person.guestKey}`}
                                onChoose={onChoose}
                                person={person}
                            />
                        ))}
                    </ul>
                )}
            </div>
        </>
    );
}
