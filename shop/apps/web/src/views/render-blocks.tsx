import type { ComponentType } from 'react';
import * as z from 'zod';

import { blockViews } from '~/content/lists/made-views';
import { SCREEN_BLOCKS } from '~/content/screen-blocks';
import { cn } from '~/lib/utils';
import type { ContentBlock } from '~/server/content';

import { anchorsOf } from './anchors';
import { BlockBoundary } from './block-boundary';
import { SiteText } from './parts/site-text';
import {
    BlockPlace,
    type BlockProps,
    type PageContent,
    type SearchParams,
    type ViewProps,
} from './types';

const BLOCK_VIEWS: Readonly<Record<string, ComponentType<BlockProps>>> =
    blockViews;

const BlockNode = z.object({
    fields: z.looseObject({ blockType: z.string(), id: z.string() }),
});

interface PageBlocksProps {
    readonly className?: string;
    readonly page: PageContent;
    readonly searchParams: SearchParams;
}

function BlockView(props: BlockProps) {
    const { blockType } = props.block;
    const View = BLOCK_VIEWS[blockType];
    if (View === undefined) {
        throw new Error(`There is no view for the block ${blockType}.`);
    }
    return <View {...props} />;
}

function BlockPart({
    anchor,
    ...props
}: Omit<BlockProps, 'place'> & { readonly anchor: string | undefined }) {
    return (
        <div className="min-w-0 empty:hidden" data-slot="block" id={anchor}>
            <BlockBoundary name={props.block.blockType}>
                <BlockView {...props} place={BlockPlace.Part} />
            </BlockBoundary>
        </div>
    );
}

export function Blocks({
    blocks,
    className,
    page,
    searchParams,
}: PageBlocksProps & { readonly blocks: readonly ContentBlock[] }) {
    const anchors = anchorsOf(page);

    return (
        blocks.length > 0 && (
            <div
                className={cn(
                    'grid grid-cols-[minmax(0,1fr)] gap-[46px] desktop:gap-[72px]',
                    className,
                )}
            >
                {blocks.map((block) => (
                    <BlockPart
                        anchor={anchors.get(block.id)}
                        block={block}
                        key={block.id}
                        page={page}
                        searchParams={searchParams}
                    />
                ))}
            </div>
        )
    );
}

export function PageText({
    className,
    entersByPart,
    page,
    searchParams,
}: PageBlocksProps & { readonly entersByPart?: boolean }) {
    const anchors = anchorsOf(page);

    return (
        <SiteText
            className={className}
            entersByPart={entersByPart}
            showBlock={(node) => {
                const block = BlockNode.parse(node).fields;
                return (
                    <BlockPart
                        anchor={anchors.get(block.id)}
                        block={block}
                        page={page}
                        searchParams={searchParams}
                    />
                );
            }}
            text={page.text}
        />
    );
}

export function ScreenView({ page, searchParams }: ViewProps) {
    const block = page.blocks.find(({ blockType }) =>
        SCREEN_BLOCKS.includes(blockType),
    );
    if (block === undefined) {
        throw new Error(`The page ${page.address} has no screen block.`);
    }
    const anchor = anchorsOf(page).get(block.id);
    const view = (
        <BlockView
            block={block}
            page={page}
            place={BlockPlace.Whole}
            searchParams={searchParams}
        />
    );

    return anchor === undefined ? view : <div id={anchor}>{view}</div>;
}
