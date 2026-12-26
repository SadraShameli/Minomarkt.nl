import Link from 'next/link';

import type { DrawingName } from '~/components/drawings';
import { EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import { SplitTitle } from '~/components/motion/split-title';
import { buttonVariants } from '~/components/ui/button';

import { AccountDrawing, DrawingShadow } from './account-drawing';
import { ACCOUNT_HEADING, ACCOUNT_TEXT } from './account-frame';
import { FOOD_ADDRESS } from './sections';

interface AccountEmptyProps {
    readonly drawing: DrawingName;
    readonly text?: string;
    readonly title: string;
}

export function AccountEmpty({ drawing, text, title }: AccountEmptyProps) {
    return (
        <div className="grid items-center gap-5 desktop:grid-cols-2 desktop:gap-10">
            <div>
                <SplitTitle className={ACCOUNT_HEADING}>{title}</SplitTitle>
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
                    className={buttonVariants({
                        className:
                            'mt-5 w-full desktop:mt-8 desktop:w-auto',
                    })}
                    effect={EntranceEffect.Rise}
                    render={<Link href={FOOD_ADDRESS} />}
                >
                    Eten bestellen
                </Enter>
            </div>
            <Enter
                className="w-[min(60%,220px)] justify-self-center desktop:w-[min(100%,480px)] desktop:justify-self-start"
                effect={EntranceEffect.Rise}
            >
                <AccountDrawing
                    className="[&_svg]:h-auto [&_svg]:w-full"
                    name={drawing}
                    shadow={DrawingShadow.Large}
                />
            </Enter>
        </div>
    );
}
