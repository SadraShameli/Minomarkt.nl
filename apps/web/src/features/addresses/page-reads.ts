export const PageReads = {
    Articles: 'articles',
    Order: 'order',
    Staff: 'staff',
    Visitor: 'visitor',
} as const;

export type PageReads = (typeof PageReads)[keyof typeof PageReads];
