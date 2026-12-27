import {
    keepPreviousData,
    useQuery,
    useQueryClient,
} from '@tanstack/react-query';

import { LIVE_QUERY } from '~/admin/lib/fresh';
import { useLive } from '~/admin/lib/live';
import { BoardAnswer } from '~/admin/lib/orders/answers';
import { ORDER_ADDRESSES } from '~/admin/lib/orders/api';
import { ORDER_KEYS } from '~/admin/lib/orders/query-keys';
import { readOrders } from '~/admin/lib/orders/read';
import { LiveKind } from '~/lib/live-change';

export interface BoardQuestion {
    readonly filter?: string;
    readonly shown?: string;
}

export function useBoard(question: BoardQuestion) {
    const client = useQueryClient();
    const words = new URLSearchParams({ ...question }).toString();
    const queryKey = [...ORDER_KEYS.board, words];
    useLive([LiveKind.Order, LiveKind.Refund], [ORDER_KEYS.board]);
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
        ...LIVE_QUERY,
    });
}

export type BoardQuery = ReturnType<typeof useBoard>;
