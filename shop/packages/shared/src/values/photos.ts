export const PhotoPlace = {
    Category: 'category',
    Company: 'company',
    Product: 'product',
    Restaurant: 'restaurant',
} as const;

export type PhotoPlace = (typeof PhotoPlace)[keyof typeof PhotoPlace];
