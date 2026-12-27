export const PointsFilter = {
    All: 'all',
    Negative: 'negative',
    Expiring: 'expiring',
    Pending: 'pending',
} as const;

export type PointsFilter = (typeof PointsFilter)[keyof typeof PointsFilter];
