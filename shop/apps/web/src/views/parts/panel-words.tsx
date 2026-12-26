import { EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import { SplitTitle } from '~/components/motion/split-title';
import { unbroken } from '~/lib/unbroken';
import { cn } from '~/lib/utils';
import type { TextView } from '~/server/content';

import { isFilled } from './is-filled';
import { SiteText } from './site-text';

const TITLE =
    'text-[clamp(32px,8.9vw,47px)] leading-[0.88] font-extrabold tracking-[-0.03em] text-balance desktop:text-[clamp(40px,5vw,72px)] large-text:text-[min(32px,14vw)]';

const TEXT = 'mt-3 max-w-[34em] desktop:mt-5 desktop:text-[20px]';

export function PanelTitle({
    children,
    className,
}: {
    readonly children: string;
    readonly className?: string;
}) {
    return (
        children !== '' && (
            <SplitTitle className={cn(TITLE, className)}>
                {unbroken(children)}
            </SplitTitle>
        )
    );
}

export function PanelText({
    className,
    text,
}: {
    readonly className?: string;
    readonly text: string | TextView | null;
}) {
    const look = cn(TEXT, className);

    if (typeof text === 'string') {
        return (
            text !== '' && (
                <Enter
                    className={cn(look, 'whitespace-pre-line')}
                    effect={EntranceEffect.Rise}
                    render={<p />}
                >
                    {unbroken(text)}
                </Enter>
            )
        );
    }
    return (
        isFilled(text) && (
            <Enter className={look} effect={EntranceEffect.Rise}>
                <SiteText
                    className="typeset-answer [--typeset-flow:var(--spacing-space-12)]"
                    text={text}
                />
            </Enter>
        )
    );
}
