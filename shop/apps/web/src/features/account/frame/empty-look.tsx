import type { ReactNode } from 'react';

import { EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import { SplitTitle } from '~/components/motion/split-title';
import { cn } from '~/lib/utils';

import { ACCOUNT_HEADING, ACCOUNT_TEXT } from './account-look';

export const EMPTY_ACTION = 'w-full desktop:w-auto';

interface EmptyLookProps {
    readonly action: ReactNode;
    readonly picture: ReactNode;
    readonly text?: string;
    readonly title: string;
}

export function EmptyLook({ action, picture, text, title }: EmptyLookProps) {
    return (
        <div className="grid items-center gap-5 desktop:grid-cols-2 desktop:gap-10">
            <div>
                <SplitTitle
                    className={cn(ACCOUNT_HEADING, 'outline-none')}
                    tabIndex={-1}
                >
                    {title}
                </SplitTitle>
                {text && (
                    <Enter
                        className={ACCOUNT_TEXT}
                        effect={EntranceEffect.Rise}
                        render={<p />}
                    >
                        {text}
                    </Enter>
                )}
                <Enter
                    className="mt-5 desktop:mt-8"
                    effect={EntranceEffect.Rise}
                >
                    {action}
                </Enter>
            </div>
            <Enter
                className="w-[min(60%,220px)] justify-self-center desktop:w-[min(100%,480px)] desktop:justify-self-start"
                effect={EntranceEffect.Rise}
            >
                {picture}
            </Enter>
        </div>
    );
}
