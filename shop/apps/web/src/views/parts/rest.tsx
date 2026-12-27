import { Panel, type PanelTone } from '~/components/page/panels';
import type { ContentBlock } from '~/server/content';

import { Blocks } from '~/views/render-blocks';
import type { BlockProps } from '~/views/types';

export function Rest({
    blocks,
    page,
    searchParams,
    tone,
}: Pick<BlockProps, 'page' | 'searchParams'> & {
    readonly blocks: readonly ContentBlock[];
    readonly tone?: PanelTone;
}) {
    return (
        blocks.length > 0 && (
            <Panel
                className="not-has-[[data-slot=block]:not(:empty)]:hidden"
                tone={tone}
            >
                <Blocks
                    blocks={blocks}
                    className="desktop:gap-[88px]"
                    page={page}
                    searchParams={searchParams}
                />
            </Panel>
        )
    );
}
