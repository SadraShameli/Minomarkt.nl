import type { ReactNode } from 'react';

import { EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import { wholeEmailWord } from '~/components/page/title-measure';

export const PART_TITLE =
    'text-[27px] leading-none font-extrabold tracking-[-0.02em] text-balance outline-none desktop:text-[clamp(32px,2.8vw,40px)]';

export const PART_TEXT =
    'mt-2 max-w-[26em] text-pretty desktop:mt-3';

interface AccountPartProps {
    readonly children: ReactNode;
    readonly heading: ReactNode;
    readonly text?: string;
}

export function AccountPart({ children, heading, text }: AccountPartProps) {
    return (
        <Enter
            className="grid gap-4 rounded-[24px] bg-white px-4 py-5 not-first:mt-[11px] desktop:grid-cols-[minmax(0,4fr)_minmax(0,8fr)] desktop:gap-x-[72px] desktop:gap-y-6 desktop:rounded-[40px] desktop:px-12 desktop:pt-11 desktop:pb-12 desktop:not-first:mt-5 narrow:gap-x-10 narrow:p-9"
            effect={EntranceEffect.Form}
            render={<section />}
        >
            <div>
                {heading}
                {text && <p className={PART_TEXT}>{wholeEmailWord(text)}</p>}
            </div>
            <div>{children}</div>
        </Enter>
    );
}
