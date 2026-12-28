import type { ComponentType } from 'react';

import { MenuBoard } from '~/blocks/menu-board/menu-board';
import { ProductOverview } from '~/blocks/product-overview/product-overview';
import { WelcomeOffer } from '~/blocks/welcome-offer/welcome-offer';
import { firstBlock } from '~/views/parts/page-blocks';
import { Blocks } from '~/views/render-blocks';
import { ScreenBlock } from '~/views/screen-block';
import type { BlockProps, OuterBlockProps, ViewProps } from '~/views/types';

function withBlocks(View: ComponentType<OuterBlockProps>) {
    return function BlockWithBlocks(props: BlockProps) {
        return <View {...props} Blocks={Blocks} />;
    };
}

const SCREEN_VIEWS = {
    'menu-board': withBlocks(MenuBoard),
    'product-overview': withBlocks(ProductOverview),
    'welcome-offer': withBlocks(WelcomeOffer),
} as const;

export function ScreenView({ page, searchParams }: ViewProps) {
    for (const [slug, View] of Object.entries(SCREEN_VIEWS)) {
        const block = firstBlock(page.blocks, slug);
        if (block !== null) {
            return (
                <ScreenBlock
                    block={block}
                    page={page}
                    searchParams={searchParams}
                    View={View}
                />
            );
        }
    }
    throw new Error(`The page ${page.id} has no screen of its own.`);
}
