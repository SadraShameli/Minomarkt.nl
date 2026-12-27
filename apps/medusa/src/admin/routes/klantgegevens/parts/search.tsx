import {
    Badge,
    Button,
    Container,
    Heading,
    Input,
    Label,
    Text,
} from '@medusajs/ui';
import { ActorKind } from '@minomarkt/shared/values/people';
import { useQuery } from '@tanstack/react-query';
import { type SubmitEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Line } from '~/admin/components/customers/block';
import { dateText } from '~/admin/components/customers/texts';
import { NotRead } from '~/admin/components/not-read';
import {
    CUSTOMERS_KEY,
    findPeople,
    type FoundPerson,
} from '~/admin/lib/customers/api';

const FEWEST_LETTERS = 2;
const FIELD = 'people-words';

interface PeopleSearchProps {
    readonly onOpen: (person: FoundPerson) => void;
    readonly onSearch: (words: string) => void;
    readonly words: string;
}

function Result({
    onOpen,
    person,
}: {
    readonly onOpen: (person: FoundPerson) => void;
    readonly person: FoundPerson;
}) {
    const { t } = useTranslation('customers');
    const { contact, kind, lastOrderAt, orders, sameEmailAsAnother } = person;
    const name = [contact.firstName, contact.lastName]
        .filter(Boolean)
        .join(' ');
    return (
        <li>
            <button
                className="hover:bg-ui-bg-base-hover focus-visible:bg-ui-bg-base-hover focus-visible:shadow-borders-focus flex w-full flex-col items-start gap-y-1 px-6 py-4 text-left outline-none"
                onClick={() => onOpen(person)}
                type="button"
            >
                <span className="flex flex-wrap items-center gap-2">
                    <Text as="span" size="small" weight="plus">
                        {name || t('people.noName')}
                    </Text>
                    <Badge size="2xsmall">
                        {kind === ActorKind.Customer
                            ? t('people.account')
                            : t('people.guest')}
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
            </button>
        </li>
    );
}

export function PeopleSearch({ onOpen, onSearch, words }: PeopleSearchProps) {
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
        <Container className="divide-y p-0">
            <div className="px-6 py-4">
                <Heading>{t('people.title')}</Heading>
                <Text className="text-ui-fg-subtle" size="small">
                    {t('people.explanation')}
                </Text>
            </div>
            <form
                className="flex flex-col gap-2 px-6 py-4 md:flex-row md:items-end"
                onSubmit={search}
                role="search"
            >
                <div className="flex flex-1 flex-col gap-y-2">
                    <Label htmlFor={FIELD} size="small">
                        {t('people.field')}
                    </Label>
                    <Input
                        autoComplete="off"
                        id={FIELD}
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
                                onOpen={onOpen}
                                person={person}
                            />
                        ))}
                    </ul>
                )}
            </div>
        </Container>
    );
}
