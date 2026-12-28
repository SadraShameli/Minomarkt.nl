import type { Id } from '@minomarkt/shared/shapes/basics';
import type { Locale } from '@minomarkt/shared/values/locale';
import {
    hashKey,
    keepPreviousData,
    type QueryKey,
    type UndefinedInitialDataOptions,
    useQuery,
} from '@tanstack/react-query';
import { useLocale } from 'next-intl';
import { useSearchParams } from 'next/navigation';
import { useState } from 'react';

import { useAskedAgain } from '~/lib/query/handed-over';

import { ownListQuestion } from './list-question';

export interface AskedList {
    readonly locale: Locale;
    readonly owner: Id;
    readonly question: string;
}

export function useOwnList<Answer extends object, Key extends QueryKey>(
    listOf: (
        asked: AskedList,
    ) => UndefinedInitialDataOptions<Answer, Error, Answer, Key>,
    owner: Id,
    address: string,
) {
    const asked = useSearchParams();
    const question = ownListQuestion((name) => asked.get(name));
    const list = listOf({ locale: useLocale(), owner, question });
    const { data, isPlaceholderData } = useQuery({
        ...list,
        ...useAskedAgain(),
        networkMode: 'always',
        placeholderData: keepPreviousData,
    });

    const [shownKey, setShownKey] = useState<QueryKey>(list.queryKey);
    if (!isPlaceholderData && hashKey(shownKey) !== hashKey(list.queryKey)) {
        setShownKey(list.queryKey);
    }

    return {
        answeredHere: {
            waitsFor: isPlaceholderData ? `${address}${question}` : null,
        },
        data,
        shownKey,
    };
}
