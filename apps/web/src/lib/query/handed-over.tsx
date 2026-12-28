'use client';

import {
    hashKey,
    type Query,
    type QueryClient,
    type QueryKey,
    replaceEqualDeep,
    useQueryClient,
} from '@tanstack/react-query';
import {
    createContext,
    type ReactNode,
    useContext,
    useEffect,
    useMemo,
} from 'react';

import { type OnDemand, useLatePart } from '~/lib/on-demand';

import type { HandedAnswer } from './hand-over';

interface Visits {
    readonly left: Set<string>;
    readonly taken: Set<string>;
}

const visitsOf = new WeakMap<QueryClient, Visits>();

interface Handed {
    readonly answers: readonly HandedAnswer[];
    readonly isJustHanded: boolean;
}

const HandedAnswers = createContext<Handed>({
    answers: [],
    isJustHanded: false,
});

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

export function useIsNewVisit(visit: string): () => boolean {
    const client = useQueryClient();

    useEffect(
        () => () => {
            readVisits(client).left.add(visit);
        },
        [client, visit],
    );

    return () => !readVisits(client).left.has(visit);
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
    useIsNewVisit(visit);
    const handed = useMemo(
        () => ({
            answers,
            isJustHanded: takeAnswers(client, visit, answers),
        }),
        [answers, client, visit],
    );

    return <HandedAnswers value={handed}>{children}</HandedAnswers>;
}

function isInvalidated<Answer, Fault, Data, Key extends QueryKey>({
    state,
}: Query<Answer, Fault, Data, Key>): boolean {
    return state.isInvalidated;
}

function isAsHanded(
    { answers }: Handed,
    queryKey: QueryKey,
    data: object,
): boolean {
    const hash = hashKey(queryKey);
    return answers.some(
        (handed) =>
            hashKey(handed.queryKey) === hash &&
            replaceEqualDeep(handed.answer, data) === handed.answer,
    );
}

export function useLiveView<Answer extends object, View>(
    queryKey: QueryKey,
    answer: Answer | undefined,
    late: OnDemand<View>,
): { readonly answer: Answer; readonly view: View } | null {
    const handed = useContext(HandedAnswers);
    const isNew = answer !== undefined && !isAsHanded(handed, queryKey, answer);
    const view = useLatePart(late, isNew);

    return isNew && view !== null ? { answer, view } : null;
}

export function useAskedAgain() {
    return {
        gcTime: Infinity,
        refetchOnMount: useContext(HandedAnswers).isJustHanded
            ? isInvalidated
            : true,
        staleTime: 0,
    } as const;
}
