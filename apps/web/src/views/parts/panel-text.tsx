import { EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import { unbroken } from '~/lib/unbroken';
import { cn } from '~/lib/utils';
import type { TextView } from '~/server/content-view';

import { isFilled } from './is-filled';
import { SiteText } from './site-text';

const TEXT = 'mt-3 max-w-[34em] desktop:mt-5 desktop:text-[20px]';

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
                    className="typeset-answer [--typeset-flow:var(--spacing-space-11-12)]"
                    text={text}
                />
            </Enter>
        )
    );
}
