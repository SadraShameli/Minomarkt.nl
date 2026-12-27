import { defineRouteConfig } from '@medusajs/admin-sdk';
import { Users } from '@medusajs/icons';
import { Button, Container, Heading, Tabs, Text } from '@medusajs/ui';
import { ActorKind } from '@minomarkt/shared/values/people';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';

import { Line, PersonBlock } from '~/admin/components/customers/block';
import { PersonContact } from '~/admin/components/customers/person-contact';
import { PersonOrders } from '~/admin/components/customers/person-orders';
import { PersonSearch } from '~/admin/components/customers/person-search';
import type { FoundPerson } from '~/admin/lib/customers/api';

import { GuestData, PersonDataTab } from './parts/data.tsx';

const DATA = 'gegevens';

const GUEST = 'gast';

const SEARCH = 'zoeken';

const TAB = 'tab';

function GuestPage({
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

export default function PeoplePage() {
    const { t } = useTranslation('customers');
    const navigate = useNavigate();
    const [question, setQuestion] = useSearchParams();
    const [words, setWords] = useState('');
    const guest = question.get(GUEST);

    function open({ customerId, guestKey, kind }: FoundPerson): void {
        const person = guestKey ?? customerId;
        if (kind === ActorKind.Customer && customerId !== null) {
            void navigate(`/customers/${encodeURIComponent(customerId)}`);
        } else if (person !== null) {
            setQuestion({ [GUEST]: person });
        }
    }

    if (guest !== null) {
        return (
            <GuestPage
                onBack={() => setQuestion({})}
                onErased={() => setQuestion({ [TAB]: DATA })}
                person={guest}
            />
        );
    }
    const tab = question.get(TAB) === DATA ? DATA : SEARCH;
    return (
        <Tabs
            onValueChange={(next) =>
                setQuestion(next === DATA ? { [TAB]: DATA } : {})
            }
            value={tab}
        >
            <Tabs.List className="mb-3">
                <Tabs.Trigger value={SEARCH}>{t('people.find')}</Tabs.Trigger>
                <Tabs.Trigger value={DATA}>{t('data.title')}</Tabs.Trigger>
            </Tabs.List>
            <Tabs.Content value={SEARCH}>
                <Container className="divide-y p-0">
                    <div className="px-6 py-4">
                        <Heading>{t('people.title')}</Heading>
                        <Text className="text-ui-fg-subtle" size="small">
                            {t('people.explanation')}
                        </Text>
                    </div>
                    <PersonSearch
                        onChoose={open}
                        onSearch={setWords}
                        words={words}
                    />
                </Container>
            </Tabs.Content>
            <Tabs.Content value={DATA}>
                <PersonDataTab />
            </Tabs.Content>
        </Tabs>
    );
}

export const config = defineRouteConfig({
    icon: Users,
    label: 'people.menu',
    translationNs: 'customers',
});
