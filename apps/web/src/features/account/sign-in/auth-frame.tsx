import type { ReactNode } from 'react';

import { AccountPizza } from '~/components/drawings/account-pizza';
import { ShadowedDrawing } from '~/components/drawings/shadowed-drawing';
import { Panel, Panels, PanelTone } from '~/components/page/panels';
import { ACCOUNT_ROOM } from '~/features/account/frame/account-looks';
import { NeedsScripts } from '~/features/account/frame/needs-scripts';

import { Benefits } from './benefits';

const OPENING =
    'pb-[calc(23px+var(--account-room)*0.04)] [--beside-column:620px] first:pt-[min(97px,86px+var(--account-room)*0.11)] desktop:min-h-0 desktop:pb-[calc(20px+var(--account-room)*0.12)] desktop:first:pt-[calc(118px+var(--account-room)*0.1)] narrow:[--beside-column:clamp(440px,56vw,620px)]';

const PIZZA =
    '[--beside-room:calc(385px+var(--account-room)*0.85)] [--beside-size:min(var(--beside-room),100vw-2*var(--spacing-gutter)-var(--beside-column)-40px)] desktop:top-[calc(118px+var(--account-room)*0.1+(var(--beside-room)-var(--beside-size))/2)] desktop:portrait:top-[calc(118px+var(--account-room)*0.1+(var(--beside-room)-var(--beside-size))/2)]';

interface AuthFrameProps {
    readonly children: ReactNode;
    readonly showsPoints: boolean;
}

export function AuthFrame({ children, showsPoints }: AuthFrameProps) {
    return (
        <Panels className={ACCOUNT_ROOM}>
            <Panel className={OPENING} tone={PanelTone.Sand}>
                <ShadowedDrawing className={PIZZA} isBeside>
                    <AccountPizza />
                </ShadowedDrawing>
                <div className="relative desktop:max-w-(--beside-column)">
                    <NeedsScripts />
                    {children}
                </div>
            </Panel>
            <Benefits showsPoints={showsPoints} />
        </Panels>
    );
}
