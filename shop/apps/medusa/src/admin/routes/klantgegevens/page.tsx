import { defineRouteConfig } from '@medusajs/admin-sdk';
import { Users } from '@medusajs/icons';
import { Tabs } from '@medusajs/ui';
import { ActorKind } from '@minomarkt/shared/values/people';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useSearchParams } from 'react-router-dom';

import type { FoundPerson } from '../../lib/customers/api.ts';
import { PersonDataTab } from './parts/data.tsx';
import { GuestPage } from './parts/person.tsx';
import { PeopleSearch } from './parts/search.tsx';

const DATA = 'gegevens';
const GUEST = 'gast';
const SEARCH = 'zoeken';
const TAB = 'tab';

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
                <PeopleSearch
                    onOpen={open}
                    onSearch={setWords}
                    words={words}
                />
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
