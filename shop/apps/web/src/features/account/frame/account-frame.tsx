import type { ReactNode } from 'react';

import type { DrawingName } from '~/components/drawings';
import { beatsOf, EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import { PageTitle } from '~/components/page/page-title';
import { Panel, Panels, type PanelTone } from '~/components/page/panels';
import { cn } from '~/lib/utils';

import { AccountDrawing, DrawingShadow } from './account-drawing';
import {
    AccountNavigation,
    AccountTabs,
    hasTabs,
} from './account-navigation';
import { SECTION_LOOKS } from './section-looks';
import type { AccountSection } from './sections';

export const ACCOUNT_ROOM =
    '[--account-room:clamp(0px,100svh-590px,300px)]';

export const ACCOUNT_HEADING =
    'text-[clamp(32px,8.9vw,47px)] leading-[0.88] font-extrabold tracking-[-0.03em] desktop:text-[clamp(40px,5vw,72px)] large-text:text-[min(32px,14vw)]';

export const ACCOUNT_TEXT =
    'mt-[11px] max-w-[34em] text-[16px] text-pretty desktop:mt-5 desktop:text-[20px]';

const OPENING =
    'pb-[calc(21px+var(--account-room)*0.076)] [--account-marker-ink:var(--color-white)] [--account-marker:var(--color-primary-950)] first:pt-[calc(81px+var(--account-room)*0.024)] data-[tone=dark]:[--account-marker-ink:var(--color-primary-950)] data-[tone=dark]:[--account-marker:var(--color-white)] desktop:pb-[calc(28px+var(--account-room)*0.2)] desktop:first:pt-[calc(106px+var(--account-room)*0.047)]';

const [TITLE_BEAT, TEXT_BEAT, TABS_BEAT, DRAWING_BEAT] = beatsOf([
    EntranceEffect.Title,
    EntranceEffect.Rise,
    EntranceEffect.Rise,
    EntranceEffect.Rise,
]);

export interface AccountFrameProps {
    readonly children: ReactNode;
    readonly drawing?: DrawingName;
    readonly introduction?: string;
    readonly opening?: ReactNode;
    readonly question?: ReactNode;
    readonly section: AccountSection;
    readonly showsPoints: boolean;
    readonly tone?: PanelTone;
}

export function AccountFrame({
    children,
    drawing,
    introduction,
    opening,
    question,
    section,
    showsPoints,
    tone,
}: AccountFrameProps) {
    const look = SECTION_LOOKS[section];
    const picture = drawing ?? look.drawing;
    const text = introduction ?? look.introduction;

    return (
        <main>
            <Panels className={ACCOUNT_ROOM}>
                <Panel className={cn(
                        OPENING,
                        picture && 'pb-[59px] desktop:pb-14',
                    )} tone={tone ?? look.tone}>
                    {question}
                    <AccountNavigation
                        section={section}
                        showsPoints={showsPoints}
                    />
                    {opening ?? (
                        <>
                            <PageTitle beat={TITLE_BEAT} title={look.title} />
                            {text && (
                                <Enter
                                    beat={TEXT_BEAT}
                                    className={ACCOUNT_TEXT}
                                    effect={EntranceEffect.Rise}
                                    render={<p />}
                                >
                                    {text}
                                </Enter>
                            )}
                        </>
                    )}
                    {hasTabs(section) && (
                        <AccountTabs beat={TABS_BEAT} section={section} />
                    )}
                    {picture && (
                        <Enter
                            beat={DRAWING_BEAT}
                            className="absolute right-gutter -bottom-[30px] h-[82px] desktop:-bottom-[60px] desktop:h-[clamp(130px,22vw-50px,240px)]"
                            effect={EntranceEffect.Rise}
                        >
                            <AccountDrawing
                                className="h-full [&_svg]:h-full [&_svg]:w-auto"
                                name={picture}
                                shadow={DrawingShadow.Small}
                            />
                        </Enter>
                    )}
                </Panel>
                {children}
            </Panels>
        </main>
    );
}
