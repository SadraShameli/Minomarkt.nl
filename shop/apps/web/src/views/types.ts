import type { ContentBlock, OpenPage } from '~/server/content';

export const BlockPlace = {
    Part: 'part',
    Whole: 'whole',
} as const;

export type BlockPlace = (typeof BlockPlace)[keyof typeof BlockPlace];

export type SearchParams = Promise<
    Readonly<Record<string, string | string[] | undefined>>
>;

export type PageContent = Pick<
    OpenPage,
    'address' | 'blocks' | 'id' | 'text' | 'title'
>;

export interface BlockProps {
    readonly block: ContentBlock;
    readonly page: PageContent;
    readonly place: BlockPlace;
    readonly searchParams: SearchParams;
}

export interface ViewProps {
    readonly page: OpenPage;
    readonly searchParams: SearchParams;
}
