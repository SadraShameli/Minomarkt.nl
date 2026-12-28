import type { ComponentType } from 'react';

import { neededBlock } from '~/views/parts/page-blocks';
import { Blocks } from '~/views/render-blocks';
import { ScreenBlock } from '~/views/screen-block';
import type { BlockProps, OuterBlockProps, ViewProps } from '~/views/types';

export function screenOf(
    slug: string,
    View: ComponentType<OuterBlockProps>,
): ComponentType<ViewProps> {
    function BlockWithBlocks(props: BlockProps) {
        return <View {...props} Blocks={Blocks} />;
    }

    return function Screen({ page, ...props }: ViewProps) {
        return (
            <ScreenBlock
                {...props}
                block={neededBlock(page.blocks, slug)}
                page={page}
                View={BlockWithBlocks}
            />
        );
    };
}
