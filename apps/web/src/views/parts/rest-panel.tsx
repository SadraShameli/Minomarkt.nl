import { Panel, type PanelTone } from '~/components/page/panels';
import type { ContentBlock } from '~/server/content-view';
import type { OuterBlockProps } from '~/views/types';

export function RestPanel({
    Blocks,
    blocks,
    page,
    searchParams,
    tone,
}: Pick<OuterBlockProps, 'Blocks' | 'page' | 'searchParams'> & {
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
