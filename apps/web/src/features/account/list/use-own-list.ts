import type { Id } from '@minomarkt/shared/shapes/basics';
import type { Locale } from '@minomarkt/shared/values/locale';
import {
    keepPreviousData,
    type QueryKey,
    type UndefinedInitialDataOptions,
    useQuery,
} from '@tanstack/react-query';
import { useLocale } from 'next-intl';
import { useSearchParams } from 'next/navigation';

import { useAskedAgain } from '~/lib/query/handed-over';

import { ownListQuestion } from './list-question';

export interface AskedList {
    readonly locale: Locale;
    readonly owner: Id;
    readonly question: string;
}

export function useOwnList<Answer, Key extends QueryKey>(
    listOf: (
        asked: AskedList,
    ) => UndefinedInitialDataOptions<Answer, Error, Answer, Key>,
    owner: Id,
    address: string,
) {
    const asked = useSearchParams();
    const question = ownListQuestion((name) => asked.get(name));
    const { data, isPlaceholderData } = useQuery({
        ...listOf({ locale: useLocale(), owner, question }),
        ...useAskedAgain(),
        placeholderData: keepPreviousData,
    });

    return {
        answeredHere: {
            waitsFor: isPlaceholderData ? `${address}${question}` : null,
        },
        data,
    };
}
