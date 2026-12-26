import {
    keepPreviousData,
    useQuery,
    useQueryClient,
} from '@tanstack/react-query';

import { LiveKind } from '../../../../lib/live-change.ts';
import { useLive } from '../../../lib/live.ts';
import { BoardAnswer } from '../../../lib/orders/answers.ts';
import { ORDER_ADDRESSES } from '../../../lib/orders/api.ts';
import { ORDER_KEYS } from '../../../lib/orders/query-keys.ts';
import { readOrders } from '../../../lib/orders/read.ts';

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
        retry: false,
    });
}

export type BoardQuery = ReturnType<typeof useBoard>;
