export const ContentPlace = {
    Shop: 'shop',
    Editor: 'cms',
} as const;

export type ContentPlace = (typeof ContentPlace)[keyof typeof ContentPlace];
