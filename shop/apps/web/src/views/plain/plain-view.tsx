import { OpeningLayout, PageOpening } from '~/components/page/page-opening';
import { Panel, Panels } from '~/components/page/panels';
import { Photo } from '~/components/photo/photo';

import { Blocks, PageText } from '../render-blocks';
import type { ViewProps } from '../types';

const PHOTO_SIZES = '(max-width: 50em) calc(100vw - 40px), min(47vw, 640px)';

export function PlainView({ page, searchParams }: ViewProps) {
    const { blocks, photo, text, title } = page;
    const hasText = (text?.root.children?.length ?? 0) > 0;

    return (
        <Panels>
            <PageOpening
                layout={photo ? OpeningLayout.Framed : OpeningLayout.Plain}
                photo={
                    photo && (
                        <Photo
                            boxShape={1}
                            isFirst
                            photo={photo}
                            sizes={PHOTO_SIZES}
                        />
                    )
                }
                title={title}
            />
            {(hasText || blocks.length > 0) && (
                <Panel>
                    <div className="grid max-w-[800px] grid-cols-[minmax(0,1fr)] gap-[46px] desktop:gap-[72px]">
                        <PageText page={page} searchParams={searchParams} />
                        <Blocks
                            blocks={blocks}
                            page={page}
                            searchParams={searchParams}
                        />
                    </div>
                </Panel>
            )}
        </Panels>
    );
}
