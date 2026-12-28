import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';

import {
    DrawingShadow,
    NamedDrawing,
} from '~/components/drawings/named-drawing';
import type { DrawingName } from '~/components/drawings/names';
import { EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import { PageTitle } from '~/components/page/page-title';
import { Panel, Panels, type PanelTone } from '~/components/page/panels';
import { cn } from '~/lib/utils';

import { AccountNavigation, AccountTabs, hasTabs } from './account-navigation';
import {
    ACCOUNT_PICTURED,
    ACCOUNT_ROOM,
    ACCOUNT_TEXT,
} from './account-looks';
import { NeedsScripts } from './needs-scripts';
import { SECTION_LOOKS } from './section-looks';
import type { AccountSection } from './sections';

const ACCOUNT_OPENING =
    'pb-[calc(21px+var(--account-room)*0.076)] [--account-marker-ink:var(--color-white)] [--account-marker:var(--color-primary-950)] first:pt-[calc(81px+var(--account-room)*0.024)] data-[tone=dark]:[--account-marker-ink:var(--color-primary-950)] data-[tone=dark]:[--account-marker:var(--color-white)] desktop:pb-[calc(28px+var(--account-room)*0.2)] desktop:first:pt-[calc(106px+var(--account-room)*0.047)]';

export interface OpeningPanel {
    readonly children: ReactNode;
    readonly className: string;
}

export function AccountPicture({ name }: { readonly name: DrawingName }) {
    return (
        <Enter
            className="absolute end-gutter -bottom-[30px] h-[82px] desktop:-bottom-[60px] desktop:h-[clamp(130px,22vw-50px,240px)]"
            effect={EntranceEffect.Rise}
        >
            <NamedDrawing
                className="h-full [&_svg]:h-full [&_svg]:w-auto"
                name={name}
                shadow={DrawingShadow.Small}
            />
        </Enter>
    );
}

export interface AccountFrameProps {
    readonly children: ReactNode;
    readonly drawing?: DrawingName | undefined;
    readonly opening?: ReactNode;
    readonly renderPanel?: (panel: OpeningPanel) => ReactNode;
    readonly section: AccountSection;
    readonly showsPoints: boolean;
    readonly tone?: PanelTone;
}

export function AccountFrame({
    children,
    drawing,
    opening,
    renderPanel,
    section,
    showsPoints,
    tone,
}: AccountFrameProps) {
    const t = useTranslations('account');
    const look = SECTION_LOOKS[section];
    const picture = drawing ?? look.drawing;
    const inside = (
        <>
            <NeedsScripts />
            <AccountNavigation section={section} showsPoints={showsPoints} />
            {opening ?? (
                <>
                    <PageTitle title={t(look.title)} />
                    {look.introduction && (
                        <Enter
                            className={ACCOUNT_TEXT}
                            effect={EntranceEffect.Rise}
                            render={<p />}
                        >
                            {t(look.introduction)}
                        </Enter>
                    )}
                </>
            )}
            {hasTabs(section) && <AccountTabs section={section} />}
        </>
    );

    return (
        <Panels className={ACCOUNT_ROOM}>
            {renderPanel ? (
                renderPanel({ children: inside, className: ACCOUNT_OPENING })
            ) : (
                <Panel
                    className={cn(ACCOUNT_OPENING, picture && ACCOUNT_PICTURED)}
                    tone={tone ?? look.tone}
                >
                    {inside}
                    {picture && <AccountPicture name={picture} />}
                </Panel>
            )}
            {children}
        </Panels>
    );
}
