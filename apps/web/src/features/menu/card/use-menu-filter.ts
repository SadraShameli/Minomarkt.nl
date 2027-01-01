'use client';

import type { Id } from '@minomarkt/shared/shapes/basics';
import type { DishLabel } from '@minomarkt/shared/values/catalogue';
import { ListGroup } from '@minomarkt/shared/values/search';
import { useQueryClient } from '@tanstack/react-query';
import { useLocale } from 'next-intl';
import {
    useCallback,
    useEffect,
    useEffectEvent,
    useLayoutEffect,
    useMemo,
    useRef,
    useState,
} from 'react';

import { measureTypedWord } from '~/features/measuring';
import { foundIds } from '~/features/search/found-ids-query';
import { cleanWord } from '~/lib/clean-word';

import type { AddressFilter } from './filter-in-address';
import { type CardFilter, pressLabel } from './menu-filter-state';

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
    const locale = useLocale();
    const client = useQueryClient();
    const lastWord = useRef('');
    const request = useRef(0);
    const pause = useRef<number>(undefined);

    const address = useRef(inAddress);
    const pending = useRef<Partial<AddressFilter['asked']> | null>(null);

    const write = useCallback((next: Partial<typeof asked>): void => {
        const current = address.current;
        if (!current) {
            pending.current = { ...pending.current, ...next };
            return;
        }
        const { word, labels } = current.asked;
        const isFirst = word === '' && labels.length === 0;
        void current.setAsked(next, { history: isFirst ? 'push' : 'replace' });
    }, []);

    useLayoutEffect(() => {
        address.current = inAddress;
        if (inAddress && pending.current) {
            const next = pending.current;
            pending.current = null;
            write(next);
        }
    }, [inAddress, write]);

    const cancel = (): void => {
        window.clearTimeout(pause.current);
        request.current += 1;
    };

    const questionFor = (wanted: string) =>
        foundIds({ group: ListGroup.Dishes, word: wanted }, locale);

    const knownFor = (wanted: string): readonly Id[] | undefined =>
        client.getQueryData(questionFor(wanted).queryKey)?.ids;

    function prepare(wanted: string): void {
        const known = knownFor(wanted);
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

    function receive(wanted: string, answer: readonly Id[] | null): void {
        setWaiting(false);
        if (answer === null) {
            setFound(null);
            setFailed(true);
            if (word !== '') {
                write({ word: '' });
            }
            return;
        }
        setFound({ ids: answer, word: wanted });
        finish(wanted);
    }

    function ask(wanted: string): void {
        cancel();
        const own = request.current;
        const tell = (answer: readonly Id[] | null): void => {
            if (own === request.current) {
                receive(wanted, answer);
            }
        };
        client.query(questionFor(wanted)).then(
            ({ ids }) => tell(ids),
            () => tell(null),
        );
    }

    function find(wanted: string): void {
        prepare(wanted);
        if (wanted !== '' && knownFor(wanted) === undefined) {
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
        if (word !== '' || lastWord.current !== '') {
            follow();
        }
        lastWord.current = word;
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
            pending.current = null;
            void inAddress?.setAsked(NOTHING_ASKED, { history: 'replace' });
        },
        filter,
        hasFailed,
        isWaiting,
        labels: asked.labels,
        press: (label) => {
            const labels = pending.current?.labels ?? asked.labels;
            write({ labels: pressLabel(labels, label) });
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
