'use client';

import type { Id } from '@minomarkt/shared/shapes/basics';
import type { DishLabel } from '@minomarkt/shared/values/catalogue';
import { useEffect, useEffectEvent, useMemo, useRef, useState } from 'react';

import { measureTypedWord } from '~/features/measuring';
import { cleanWord } from '~/features/menu/catalogue/selection';
import { answerInTime } from '~/lib/answer-in-time';

import type { AddressFilter } from './filter-in-address';
import { type CardFilter, pressLabel } from './menu-filter-state';
import { searchCard } from './search-card-action';

interface Found {
    readonly ids: readonly Id[];
    readonly word: string;
}

export interface MenuFilterState {
    readonly clear: () => void;
    readonly filter: CardFilter;
    readonly hasFailed: boolean;
    readonly isWaiting: boolean;
    readonly labels: readonly DishLabel[];
    readonly press: (label: DishLabel) => void;
    readonly send: () => void;
    readonly type: (word: string) => void;
    readonly typed: string;
}

const TYPING_PAUSE_MS = 150;
const NOTHING_ASKED: AddressFilter['asked'] = { labels: [], word: '' };

export function useMenuFilter(
    inAddress: AddressFilter | null,
): MenuFilterState {
    const asked = inAddress?.asked ?? NOTHING_ASKED;
    const word = cleanWord(asked.word);
    const [typed, setTyped] = useState(word);
    const [found, setFound] = useState<Found | null>(null);
    const [hasFailed, setFailed] = useState(false);
    const [isWaiting, setWaiting] = useState(false);
    const [followed, setFollowed] = useState('');
    const [answers, setAnswers] = useState<ReadonlyMap<string, readonly Id[]>>(
        new Map(),
    );
    const request = useRef(0);
    const pause = useRef<number>(undefined);

    const write = (next: Partial<typeof asked>): void => {
        const isFirst = asked.word === '' && asked.labels.length === 0;
        void inAddress?.setAsked(next, {
            history: isFirst ? 'push' : 'replace',
        });
    };

    const cancel = (): void => {
        window.clearTimeout(pause.current);
        request.current += 1;
    };

    function prepare(wanted: string): void {
        const known = answers.get(wanted);
        setFailed(false);
        setWaiting(wanted !== '' && known === undefined);
        if (known !== undefined || wanted === '') {
            setFound(known ? { ids: known, word: wanted } : null);
        }
    }

    function finish(wanted: string): void {
        if (word !== wanted) {
            write({ word: wanted });
            measureTypedWord(wanted);
        }
    }

    function receive(wanted: string, answer: Id[] | string | null): void {
        setWaiting(false);
        if (typeof answer === 'string' || answer === null) {
            setFound(null);
            setFailed(true);
            if (word !== '') {
                write({ word: '' });
            }
            return;
        }
        setAnswers((before) => new Map(before).set(wanted, answer));
        setFound({ ids: answer, word: wanted });
        finish(wanted);
    }

    function ask(wanted: string): void {
        cancel();
        const own = request.current;
        void answerInTime(() => searchCard(wanted)).then((answer) => {
            if (own === request.current) {
                receive(wanted, answer);
            }
        });
    }

    function find(wanted: string): void {
        prepare(wanted);
        if (wanted !== '' && !answers.has(wanted)) {
            ask(wanted);
            return;
        }
        cancel();
        if (wanted !== '') {
            finish(wanted);
        } else if (word !== '') {
            write({ word: '' });
        }
    }

    if (word !== followed) {
        setFollowed(word);
        if (word !== (found?.word ?? '')) {
            setTyped(word);
            prepare(word);
        }
    }

    const follow = useEffectEvent((): void => {
        if (word === '') {
            cancel();
        } else if (word !== found?.word) {
            ask(word);
        }
    });

    useEffect(() => {
        follow();
    }, [word]);

    useEffect(
        () => () => {
            window.clearTimeout(pause.current);
            request.current += 1;
        },
        [],
    );

    const filter = useMemo(
        () => ({ foundIds: found?.ids ?? null, labels: asked.labels }),
        [asked.labels, found],
    );

    return {
        clear: () => {
            cancel();
            setTyped('');
            setFound(null);
            setFailed(false);
            setWaiting(false);
            void inAddress?.setAsked(NOTHING_ASKED, { history: 'replace' });
        },
        filter,
        hasFailed,
        isWaiting,
        labels: asked.labels,
        press: (label) => {
            write({ labels: pressLabel(asked.labels, label) });
        },
        send: () => {
            find(cleanWord(typed));
        },
        type: (next) => {
            setTyped(next);
            cancel();
            const wanted = cleanWord(next);
            setWaiting(wanted !== '');
            pause.current = window.setTimeout(
                () => find(wanted),
                wanted === '' ? 0 : TYPING_PAUSE_MS,
            );
        },
        typed,
    };
}
