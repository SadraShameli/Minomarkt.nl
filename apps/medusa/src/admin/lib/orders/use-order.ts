import { OrderForStaff } from '@minomarkt/shared/shapes/order';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';

import { readFromShop, repeatOf } from '~/admin/components/access/read-shop';
import { type ASKS_AGAIN, LIVE_QUERY } from '~/admin/lib/fresh';

import { ORDER_ADDRESSES } from './api';

const LOOK_EVERY_MS = 30_000;

const ORDERS = ['shop', 'orders'] as const;

export const ORDER_KEYS = {
    all: ORDERS,
    board: [...ORDERS, 'board'],
    days: [...ORDERS, 'days'],
    day: (day: string) => [...ORDERS, 'days', day] as const,
    menu: [...ORDERS, 'menu'],
    order: (id: string) => [...ORDERS, 'order', id] as const,
    search: (question: string) => [...ORDERS, 'search', question] as const,
} as const;

const FRESH_FOR_MS = 5000;

export function useOrder(orderId: string, asking?: typeof ASKS_AGAIN) {
    return useQuery({
        queryFn: (context) =>
            readFromShop(
                ORDER_ADDRESSES.order(orderId),
                OrderForStaff,
                repeatOf(context),
            ),
        queryKey: ORDER_KEYS.order(orderId),
        refetchOnWindowFocus: false,
        ...asking,
        ...LIVE_QUERY,
        staleTime: FRESH_FOR_MS,
    });
}

export function useNow(): Date {
    const [now, setNow] = useState(() => new Date());
    useEffect(() => {
        const timer = setInterval(() => setNow(new Date()), LOOK_EVERY_MS);
        return () => clearInterval(timer);
    }, []);
    return now;
}

export function useLatest() {
    const turn = useRef(0);

    function start(): () => boolean {
        turn.current += 1;
        const own = turn.current;
        return () => own === turn.current;
    }

    return { forget: () => void start(), start };
}
