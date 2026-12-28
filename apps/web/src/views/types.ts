import type { SearchParams } from 'nuqs/server';
import type { ComponentType } from 'react';

import type { ContentBlock } from '~/server/content-view';
import type { OpenPage } from '~/server/content/pages';

import type { ViewName } from './pick-view';

export const BlockPlace = {
    Part: 'part',
    Whole: 'whole',
} as const;

export type BlockPlace = (typeof BlockPlace)[keyof typeof BlockPlace];

export type PageContent = Pick<
    OpenPage,
    'address' | 'blocks' | 'id' | 'text' | 'title'
>;

export interface PageBlocksProps {
    readonly className?: string;
    readonly page: PageContent;
    readonly searchParams: Promise<SearchParams>;
}

export type BlocksView = ComponentType<
    PageBlocksProps & { readonly blocks: readonly ContentBlock[] }
>;

export interface BlockProps {
    readonly block: ContentBlock;
    readonly isForVisitor?: boolean | undefined;
    readonly page: PageContent;
    readonly place: BlockPlace;
    readonly searchParams: Promise<SearchParams>;
}

export interface OuterBlockProps extends BlockProps {
    readonly Blocks: BlocksView;
}

export type Views = Partial<
    Readonly<Record<ViewName, ComponentType<ViewProps>>>
>;

export interface ViewProps {
    readonly isForVisitor?: boolean | undefined;
    readonly page: OpenPage;
    readonly searchParams: Promise<SearchParams>;
}
