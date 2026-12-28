'use client';

import {
    type Query,
    type QueryClient,
    type QueryKey,
    useQueryClient,
} from '@tanstack/react-query';
import {
    createContext,
    type ReactNode,
    useContext,
    useEffect,
    useMemo,
} from 'react';

import type { HandedAnswer } from './hand-over';

interface Visits {
    readonly left: Set<string>;
    readonly taken: Set<string>;
}

const visitsOf = new WeakMap<QueryClient, Visits>();

const IsJustHanded = createContext(false);

function readVisits(client: QueryClient): Visits {
    const known = visitsOf.get(client);
    if (known) {
        return known;
    }
    const visits = { left: new Set<string>(), taken: new Set<string>() };
    visitsOf.set(client, visits);
    return visits;
}

function takeAnswers(
    client: QueryClient,
    visit: string,
    answers: readonly HandedAnswer[],
): boolean {
    const { left, taken } = readVisits(client);
    if (!taken.has(visit)) {
        taken.add(visit);
        for (const { answer, queryKey } of answers) {
            client.setQueryData(queryKey, answer);
        }
    }
    return !left.has(visit);
}

export function HandedOver({
    answers,
    children,
    visit,
}: {
    readonly answers: readonly HandedAnswer[];
    readonly children: ReactNode;
    readonly visit: string;
}) {
    const client = useQueryClient();
    const isJustHanded = useMemo(
        () => takeAnswers(client, visit, answers),
        [answers, client, visit],
    );

    useEffect(
        () => () => {
            readVisits(client).left.add(visit);
        },
        [client, visit],
    );

    return <IsJustHanded value={isJustHanded}>{children}</IsJustHanded>;
}

function isInvalidated<Answer, Fault, Data, Key extends QueryKey>({
    state,
}: Query<Answer, Fault, Data, Key>): boolean {
    return state.isInvalidated;
}

export function useAskedAgain() {
    return {
        refetchOnMount: useContext(IsJustHanded) ? isInvalidated : true,
        staleTime: 0,
    } as const;
}
