'use client';

import { ListGroup } from '@minomarkt/shared/values/search';
import { useQuery } from '@tanstack/react-query';
import { useLocale, useTranslations } from 'next-intl';
import {
    createContext,
    type ReactNode,
    useContext,
    useMemo,
    useState,
} from 'react';

import { AddressHere } from '~/components/page/address-here';
import { List } from '~/components/page/list';
import { MenuNowPlace } from '~/features/menu/menu-now';
import { foundIds } from '~/features/search/found-ids-query';
import { parametersOf } from '~/lib/list-question';
import { useIdle } from '~/lib/use-idle';

import { cardOfDish } from './card-of-dish';
import {
    type CatalogueBase,
    type CatalogueQuestion,
    type CatalogueView,
    catalogueView,
} from './catalogue-view';
import { CatalogueWishProvider } from './catalogue-wish';
import { dishList } from './dish-list-query';
import { addressOfSelection, askedPage, selectionOf } from './selection';

interface CatalogueHereProps {
    readonly base: CatalogueBase;
    readonly children: ReactNode;
    readonly first: CatalogueView;
    readonly isAnswered: boolean;
}

interface Shown {
    readonly base: CatalogueBase;
    readonly view: CatalogueView;
}

const ShownContext = createContext<Shown | null>(null);

function addressOf(
    { book }: CatalogueBase,
    { page, selection }: CatalogueQuestion,
): string {
    return addressOfSelection(selection, book, page);
}

function questionIn(
    search: string,
    { book }: CatalogueBase,
    { selection: { place } }: CatalogueView,
): CatalogueQuestion {
    const asked = parametersOf(search);
    return {
        page: askedPage(asked),
        selection: selectionOf(asked, place, book),
    };
}

function useCatalogueWords() {
    const locale = useLocale();
    const common = useTranslations('common');
    const counts = useTranslations('common.count');
    const labels = useTranslations('common.dish.labels');
    const menu = useTranslations('menu');
    const t = useTranslations('menu.catalogue');
    return useMemo(
        () => ({ common, counts, labels, locale, menu, t }),
        [common, counts, labels, locale, menu, t],
    );
}

function useViewHere({
    base,
    first,
    isAnswered,
}: Omit<CatalogueHereProps, 'children'>) {
    const words = useCatalogueWords();
    const isIdle = useIdle();
    const [asked, setAsked] = useState<CatalogueQuestion>(first);
    const [last, setLast] = useState(first);
    const { word } = asked.selection;
    const isFirst = addressOf(base, asked) === addressOf(base, first);
    const { data: list, isError: hasNoList } = useQuery({
        ...dishList(words.locale),
        enabled: isIdle || !isFirst,
    });
    const { data: found, isError: hasNoWord } = useQuery({
        ...foundIds({ group: ListGroup.Dishes, word }, words.locale),
        enabled: !isFirst && word !== '',
    });
    const ids = found?.ids ?? null;
    const isReady = list !== undefined && (word === '' || ids !== null);

    const view = useMemo(() => {
        if (isFirst) {
            return first;
        }
        return isReady
            ? catalogueView(
                  base,
                  { dishes: list.dishes, toCard: cardOfDish },
                  ids,
                  asked,
                  words,
              )
            : null;
    }, [asked, base, first, ids, isFirst, isReady, list, words]);
    if (view !== null && view !== last) {
        setLast(view);
    }
    const hasFailed =
        view === null && ((hasNoList && list === undefined) || hasNoWord);

    return {
        hasFailed: isFirst ? !isAnswered : hasFailed,
        read: (search: string) => {
            const next = questionIn(search, base, first);
            if (addressOf(base, next) !== addressOf(base, asked)) {
                setAsked(next);
            }
        },
        view: view ?? last,
        waitsFor: view === null && !hasFailed ? addressOf(base, asked) : null,
    };
}

export function CatalogueHere({
    base,
    children,
    first,
    isAnswered,
}: CatalogueHereProps) {
    const { hasFailed, read, view, waitsFor } = useViewHere({
        base,
        first,
        isAnswered,
    });
    const shown = useMemo(() => ({ base, view }), [base, view]);

    return (
        <ShownContext value={shown}>
            <AddressHere onRead={read} />
            <List
                answeredHere={{ waitsFor }}
                className="contents"
                hasFailed={hasFailed}
            >
                <CatalogueWishProvider
                    book={base.book}
                    groups={base.groups}
                    selection={view.selection}
                >
                    <MenuNowPlace>{children}</MenuNowPlace>
                </CatalogueWishProvider>
            </List>
        </ShownContext>
    );
}

export function useCatalogue(): Shown {
    const shown = useContext(ShownContext);
    if (shown === null) {
        throw new Error('A part of the order page stands outside its view');
    }
    return shown;
}
