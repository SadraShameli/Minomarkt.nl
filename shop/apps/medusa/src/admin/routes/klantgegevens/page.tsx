import { defineRouteConfig } from '@medusajs/admin-sdk';
import { Users } from '@medusajs/icons';
import { ActorKind } from '@minomarkt/shared/values/people';
import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';

import type { FoundPerson } from '../../lib/customers/api.ts';
import { GuestPage } from './parts/person.tsx';
import { PeopleSearch } from './parts/search.tsx';

const GUEST = 'gast';

export default function PeoplePage() {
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

    return guest === null ? (
        <PeopleSearch onOpen={open} onSearch={setWords} words={words} />
    ) : (
        <GuestPage onBack={() => setQuestion({})} person={guest} />
    );
}

export const config = defineRouteConfig({
    icon: Users,
    label: 'people.menu',
    translationNs: 'customers',
});
