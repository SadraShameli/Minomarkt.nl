import { keepPreviousData, useQuery } from '@tanstack/react-query';

import { readFromShop, repeatOf } from '~/admin/components/access/read-shop';
import { ASKS_AGAIN, LIVE_QUERY } from '~/admin/lib/fresh';
import { BoardAnswer } from '~/admin/lib/orders/answers';
import { ORDER_ADDRESSES } from '~/admin/lib/orders/api';
import { ORDER_KEYS } from '~/admin/lib/orders/query-keys';

const BOARD_MS = 5000;

export interface BoardQuestion {
    readonly filter?: string;
    readonly shown?: string;
}

export function useBoard(question: BoardQuestion) {
    const words = new URLSearchParams({ ...question }).toString();
    return useQuery({
        placeholderData: keepPreviousData,
        queryFn: (context) =>
            readFromShop(
                `${ORDER_ADDRESSES.board}?${words}`,
                BoardAnswer,
                repeatOf(context),
            ),
        queryKey: [...ORDER_KEYS.board, words],
        refetchOnWindowFocus: false,
        ...ASKS_AGAIN,
        refetchInterval: BOARD_MS,
        ...LIVE_QUERY,
    });
}

export type BoardQuery = ReturnType<typeof useBoard>;
