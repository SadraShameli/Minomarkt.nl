import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';

import { LIVE_MS, LIVE_QUERY, useIsOld } from '~/admin/lib/fresh';
import type { PrintBoard } from '~/workflows/printing/read/board-shape';

import {
    BoardFault,
    forgetShownRequests,
    PRINT_KEYS,
    readPrintBoard,
} from './api';

const ASK_EVERY_MS = 5000;

export function usePrintBoard() {
    const client = useQueryClient();
    const [now, setNow] = useState(() => new Date());
    const { data, dataUpdatedAt, error, isFetching, refetch } = useQuery({
        queryFn: () =>
            readPrintBoard(
                client.getQueryData<PrintBoard>(PRINT_KEYS.board) !== undefined,
            ),
        queryKey: PRINT_KEYS.board,
        refetchInterval: ASK_EVERY_MS,
        refetchIntervalInBackground: true,
        ...LIVE_QUERY,
    });

    useEffect(() => {
        if (data) {
            forgetShownRequests(data);
        }
    }, [data]);

    useEffect(() => {
        const timer = setInterval(() => setNow(new Date()), ASK_EVERY_MS);
        return () => clearInterval(timer);
    }, []);

    const isLate = useIsOld(dataUpdatedAt, LIVE_MS);
    const elapsed = Math.max(0, now.getTime() - dataUpdatedAt);
    return {
        board: data,
        isFetching,
        isOld: error !== null || isLate,
        isSessionOver: error instanceof BoardFault && error.isSessionOver,
        now: data ? new Date(new Date(data.now).getTime() + elapsed) : now,
        readAt: new Date(dataUpdatedAt),
        refetch,
    };
}
