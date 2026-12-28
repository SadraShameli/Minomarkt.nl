import { isProblem } from '@minomarkt/shared/shapes/answers';
import { getTranslations } from 'next-intl/server';
import { headers } from 'next/headers';

import { MenuScreen } from '~/components/drawings/menu-screen';
import { MovementName } from '~/components/drawings/motions';
import { MovingDrawing } from '~/components/drawings/moving-drawing';
import { NoOrderBar } from '~/components/frame/no-order-bar';
import { EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import { OpeningLayout, PageOpening } from '~/components/page/page-opening';
import { Panels, PanelTone } from '~/components/page/panels';
import { PartMessages } from '~/components/part-messages';
import { readStaff } from '~/content/sign-in/medusa-staff';
import {
    BoardFault,
    BoardPage,
    NoDesigns,
} from '~/features/menu-designs/board/board-page';
import { loadDesigns } from '~/features/menu-designs/menu/load-designs';
import { readPageBreadcrumb, trailOf } from '~/views/parts/read-trail';
import { RestPanel } from '~/views/parts/rest-panel';
import type { OuterBlockProps } from '~/views/types';

const PLACES =
    '[--receipt-room:394px] [--receipt-width:350px] min-[1001px]:grid min-[1001px]:grid-cols-[minmax(0,1fr)] min-[1001px]:grid-rows-[auto_1fr]';
const OPENING =
    'min-h-0 justify-center pb-7 short:pb-5 desktop:min-h-0 desktop:pb-10 min-[1001px]:col-start-1 min-[1001px]:row-start-1 min-[1001px]:min-h-size-258-300 desktop:[@media(min-height:1101px)]:min-h-size-258-300 [@media(min-width:1001px)_and_(max-height:760px)]:min-h-size-202-236 [@media(min-width:1001px)_and_(max-height:760px)]:pb-space-23-28';
const WORDS_BESIDE_DRAWING =
    '[&>[data-slot=opening-content]]:pe-[95px] desktop:[&>[data-slot=opening-content]]:pe-60 min-[1001px]:[&>[data-slot=opening-content]]:pe-[calc(var(--receipt-room)+260px)]';
const INTRODUCTION =
    '[&_[data-slot=opening-introduction]]:mt-[9px] [&_[data-slot=opening-introduction]]:-me-[95px] short:[&_[data-slot=opening-introduction]]:hidden desktop:[&_[data-slot=opening-introduction]]:mt-3.5 desktop:[&_[data-slot=opening-introduction]]:me-0';
const TEXT =
    '[&_[data-slot=opening-text]]:max-w-[520px] [&_[data-slot=opening-text]]:text-[16px] [&_[data-slot=opening-text]]:leading-[1.4] desktop:[&_[data-slot=opening-text]]:text-[19px]';
const DRAWING =
    'absolute top-24 end-4 w-[94px] short:top-[78px] short:w-[82px] desktop:top-auto desktop:end-gutter desktop:bottom-[-34px] desktop:w-[190px] min-[1001px]:end-[calc(var(--spacing-gutter)+var(--receipt-room))] min-[1001px]:w-[calc(clamp(190px,17vw,240px)*var(--drawing-scale))] [@media(min-width:1001px)_and_(max-height:760px)]:w-size-152-176';

function ScreenAtEdge() {
    return (
        <Enter
            aria-hidden
            beat={0}
            className={DRAWING}
            data-drawing-area=""
            effect={EntranceEffect.Drawing}
        >
            <MovingDrawing className="block" movement={MovementName.MenuScreen}>
                <MenuScreen className="block h-auto w-full overflow-visible" />
            </MovingDrawing>
        </Enter>
    );
}

async function DesignsOfToday({
    isForVisitor,
}: {
    readonly isForVisitor: boolean;
}) {
    const [loaded, staff] = await Promise.all([
        loadDesigns(),
        isForVisitor
            ? headers().then((incoming) => readStaff(incoming))
            : null,
    ]);
    if (isProblem(loaded)) {
        return <BoardFault />;
    }

    return loaded.designs.length === 0 ? (
        <NoDesigns />
    ) : (
        <BoardPage isStaff={staff !== null} loaded={loaded} />
    );
}

export async function MenuBoard({
    Blocks,
    block,
    isForVisitor = false,
    page,
    searchParams,
}: OuterBlockProps) {
    const t = await getTranslations('menuBoard');
    const trail = trailOf(await readPageBreadcrumb(page));

    return (
        <>
            <NoOrderBar />
            <Panels className={PLACES} data-menu-board="">
                <PageOpening
                    bottom={<ScreenAtEdge />}
                    className={`${OPENING} ${WORDS_BESIDE_DRAWING} ${INTRODUCTION} ${TEXT}`}
                    layout={OpeningLayout.Plain}
                    text={t('introduction')}
                    title={page.title}
                    tone={PanelTone.Dark}
                    trail={trail}
                />
                <PartMessages parts={['menuBoard', 'menuSheets']}>
                    <DesignsOfToday isForVisitor={isForVisitor} />
                </PartMessages>
                <RestPanel
                    Blocks={Blocks}
                    blocks={page.blocks.filter(({ id }) => id !== block.id)}
                    page={page}
                    searchParams={searchParams}
                    tone={PanelTone.Light}
                />
            </Panels>
        </>
    );
}
