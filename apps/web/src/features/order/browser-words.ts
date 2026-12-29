const WORDS_OF_BOTH = ['questions', 'refunds', 'steps'] as const;

export const ORDER_WORDS = [
    ...WORDS_OF_BOTH,
    'actions',
    'cards',
    'facts',
    'keep',
] as const;

export const OWN_ORDER_WORDS = [...WORDS_OF_BOTH, 'receipts'] as const;
