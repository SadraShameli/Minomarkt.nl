import type { ReactNode } from 'react';

import { PageTitle } from '~/components/page/page-title';
import { Panel, PanelTone } from '~/components/page/panels';
import { measureTitle } from '~/components/page/title-measure';
import { Trail, type TrailLink } from '~/components/page/trail';
import { cn } from '~/lib/utils';

interface PhotoOpeningProps {
    readonly bottom: ReactNode;
    readonly children: ReactNode;
    readonly className?: string;
    readonly photo: ReactNode;
    readonly title: string;
    readonly titleBeat: number;
    readonly tone?: PanelTone;
    readonly trail: readonly TrailLink[];
}

const PHONE =
    'max-desktop:max-h-[calc(100svh-var(--panel-peek))] max-desktop:min-h-[calc(100svh-var(--panel-peek))] max-desktop:justify-evenly max-desktop:pb-[84px] max-desktop:[--words-air:clamp(0px,(100svh-760px)*0.15,26px)] max-desktop:first:pt-[79px]';

const BESIDE =
    'beside:grid beside:max-h-none beside:min-h-0 beside:grid-cols-[44vw_minmax(0,1fr)] beside:items-center beside:gap-x-6 beside:pb-[37px]';

const DESKTOP =
    'desktop:grid desktop:min-h-0! desktop:grid-cols-[auto_minmax(0,1fr)] desktop:items-center desktop:gap-x-[clamp(28px,4vw,72px)] desktop:pb-11 desktop:first:pt-[124px] desktop:portrait:first:pt-[148px] low:pb-9 low:first:pt-28';

const PHOTO_SIZE =
    'desktop:[--photo-size:min(100svh-198px,47vw,700px)] low:[--photo-size:min(100svh-178px,47vw,700px)]';

export function PhotoOpening({
    bottom,
    children,
    className,
    photo,
    title,
    titleBeat,
    tone = PanelTone.Sand,
    trail,
}: PhotoOpeningProps) {
    return (
        <Panel
            className={cn(
                'group/opening flex flex-col',
                PHONE,
                BESIDE,
                DESKTOP,
                PHOTO_SIZE,
                className,
            )}
            data-bar-keeps=""
            isTall
            tone={tone}
        >
            {photo}
            <div className="@container min-w-0 [--title-inset:0px] max-desktop:flex-none">
                <Trail
                    beat={0}
                    className="max-desktop:mb-[calc(4px+var(--words-air)/2)]"
                    links={trail}
                />
                <PageTitle
                    beat={titleBeat}
                    className={
                        measureTitle(title).isLong
                            ? 'desktop:max-[1024px]:[--fit-size:12cqi]!'
                            : 'desktop:max-[1024px]:[--fit-size:min(69px,18cqi)]!'
                    }
                    title={title}
                />
                <div className="max-desktop:mt-[calc(var(--words-air)*0.7)]">
                    {children}
                </div>
            </div>
            {bottom}
        </Panel>
    );
}
