const ORDERS = ['shop', 'orders'] as const;

export const ORDER_KEYS = {
    all: ORDERS,
    board: [...ORDERS, 'board'],
    days: [...ORDERS, 'days'],
    day: (day: string) => [...ORDERS, 'days', day] as const,
    menu: [...ORDERS, 'menu'],
    order: (id: string) => [...ORDERS, 'order', id] as const,
    searches: [...ORDERS, 'search'],
    search: (question: string) => [...ORDERS, 'search', question] as const,
} as const;
