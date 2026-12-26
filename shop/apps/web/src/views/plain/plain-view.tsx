import { Cloche } from '~/components/drawings/cloche';
import { MovementName } from '~/components/drawings/motions';
import { MovingDrawing } from '~/components/drawings/moving-drawing';
import { EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import { OpeningLayout, PageOpening } from '~/components/page/page-opening';
import { Panel, Panels } from '~/components/page/panels';
import { Photo } from '~/components/photo/photo';
import { cn } from '~/lib/utils';

import { Contents } from '../parts/contents';
import { markSections } from '../parts/headings';
import { isFilled } from '../parts/is-filled';
import { readPageBreadcrumb, trailOf } from '../parts/read-trail';
import { Blocks, PageText } from '../render-blocks';
import type { ViewProps } from '../types';

const PHOTO_SIZES = '(max-width: 50em) calc(100vw - 40px), min(47vw, 640px)';

const CLOCHE_OPENING =
    'min-h-0 pb-[33px] desktop:min-h-[400px] desktop:pb-16 desktop:[@media(min-height:1101px)]:min-h-[400px] desktop:[&>[data-slot=opening-content]]:pr-80 [&_[data-slot=opening-introduction]]:min-h-touch [&_[data-slot=opening-introduction]]:pr-[95px] desktop:[&_[data-slot=opening-introduction]]:pr-0';

export const CONTENTS_LAYOUT =
    'desktop:grid desktop:grid-cols-[minmax(0,1fr)_240px] desktop:justify-between desktop:gap-x-8 navigation:grid-cols-[minmax(0,800px)_minmax(0,400px)] navigation:gap-x-18';

function ClocheAtEdge() {
    return (
        <Enter
            aria-hidden
            beat={0}
            className="pointer-events-none absolute right-gutter bottom-[-26px] w-[90px] desktop:bottom-[-40px] desktop:w-[clamp(200px,19vw,280px)]"
            data-drawing-area=""
            effect={EntranceEffect.Drawing}
        >
            <MovingDrawing movement={MovementName.Cloche}>
                <Cloche className="h-auto w-full" />
            </MovingDrawing>
        </Enter>
    );
}

export async function PlainView({ page, searchParams }: ViewProps) {
    const { photo, title } = page;
    const { sections, ...marked } = markSections(page);
    const shown = { ...page, ...marked };
    const trail = trailOf(await readPageBreadcrumb(page));

    return (
        <Panels>
            <PageOpening
                bottom={photo ? null : <ClocheAtEdge />}
                className={photo ? undefined : CLOCHE_OPENING}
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
                trail={trail}
            />
            {(isFilled(shown.text) || shown.blocks.length > 0) && (
                <Panel
                    className={cn(sections.length > 0 && CONTENTS_LAYOUT)}
                >
                    <Contents sections={sections} />
                    <div className="grid max-w-[800px] min-w-0 grid-cols-[minmax(0,1fr)] gap-[46px] wrap-break-word desktop:gap-[72px]">
                        <PageText page={shown} searchParams={searchParams} />
                        <Blocks
                            blocks={shown.blocks}
                            page={shown}
                            searchParams={searchParams}
                        />
                    </div>
                </Panel>
            )}
        </Panels>
    );
}
