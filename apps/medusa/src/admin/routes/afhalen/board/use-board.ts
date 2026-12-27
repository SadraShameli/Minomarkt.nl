import {
    keepPreviousData,
    useQuery,
    useQueryClient,
} from '@tanstack/react-query';

import { ASKS_AGAIN, LIVE_QUERY } from '~/admin/lib/fresh';
import { BoardAnswer } from '~/admin/lib/orders/answers';
import { ORDER_ADDRESSES } from '~/admin/lib/orders/api';
import { ORDER_KEYS } from '~/admin/lib/orders/query-keys';
import { readOrders } from '~/admin/lib/orders/read';

const BOARD_MS = 5000;

export interface BoardQuestion {
    readonly filter?: string;
    readonly shown?: string;
}

export function useBoard(question: BoardQuestion) {
    const client = useQueryClient();
    const words = new URLSearchParams({ ...question }).toString();
    const queryKey = [...ORDER_KEYS.board, words];
    return useQuery({
        placeholderData: keepPreviousData,
        queryFn: () =>
            readOrders(
                `${ORDER_ADDRESSES.board}?${words}`,
                BoardAnswer,
                client.getQueryData(queryKey) !== undefined,
            ),
        queryKey,
        refetchOnWindowFocus: false,
        ...ASKS_AGAIN,
        refetchInterval: BOARD_MS,
        ...LIVE_QUERY,
    });
}

export type BoardQuery = ReturnType<typeof useBoard>;
