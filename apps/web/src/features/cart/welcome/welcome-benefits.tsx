import { NamedDrawing } from '~/components/drawings/named-drawing';
import { DrawingName } from '~/components/drawings/names';
import { EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import type { PageLink } from '~/components/page/arrow-link';
import { Panel, PanelTone } from '~/components/page/panels';
import { unbroken } from '~/lib/unbroken';
import { cn } from '~/lib/utils';
import { PanelTitle } from '~/views/parts/panel-title';

import { OrderAction } from './order-action';

const DRAWINGS_BY_WORD = [
    ['servicekosten', DrawingName.Coins],
    ['afhaaltijd', DrawingName.Calendar],
    ['warm', DrawingName.Cloche],
    ['punten', DrawingName.Coin],
] as const;

export function drawingOfBenefit(benefit: string): DrawingName | null {
    const text = benefit.toLowerCase();
    return DRAWINGS_BY_WORD.find(([word]) => text.includes(word))?.[1] ?? null;
}

interface WelcomeBenefitsProps {
    readonly benefits: readonly string[];
    readonly order: PageLink;
    readonly text: string;
    readonly title: string;
}

function Benefit({ text }: { readonly text: string }) {
    const drawing = drawingOfBenefit(text);

    return (
        <Enter
            className={cn(
                'grid items-center gap-3.5 border-t-2 border-primary-800 py-3.5 text-[18px] leading-[1.2] font-bold tracking-[-0.01em] text-pretty first:border-t-0 last:pb-0 desktop:gap-6.5 desktop:py-5 desktop:text-[26px] narrow:gap-4.5 narrow:text-[21px]',
                drawing !== null &&
                    'grid-cols-[minmax(0,1fr)_58px] desktop:grid-cols-[92px_minmax(0,1fr)] narrow:grid-cols-[72px_minmax(0,1fr)]',
            )}
            effect={EntranceEffect.Row}
            render={<li />}
        >
            {drawing !== null && (
                <div
                    className="justify-self-center max-desktop:order-1"
                    data-drawing=""
                >
                    <NamedDrawing
                        className="[&>svg]:block [&>svg]:h-13.5 [&>svg]:w-auto [&>svg]:max-w-14.5 desktop:[&>svg]:h-21 desktop:[&>svg]:max-w-23 narrow:[&>svg]:h-16.5 narrow:[&>svg]:max-w-18"
                        name={drawing}
                    />
                </div>
            )}
            <span>{unbroken(text)}</span>
        </Enter>
    );
}

export function WelcomeBenefits({
    benefits,
    order,
    text,
    title,
}: WelcomeBenefitsProps) {
    if (benefits.length === 0) {
        return null;
    }

    return (
        <Panel
            className="desktop:grid desktop:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] desktop:items-center desktop:gap-x-22 desktop:gap-y-8 narrow:gap-x-10"
            tone={PanelTone.Dark}
        >
            <div>
                <PanelTitle>{title}</PanelTitle>
                {text !== '' && (
                    <Enter
                        className="mt-3 max-w-[36ch] text-pretty desktop:mt-5.5 desktop:text-[20px]"
                        effect={EntranceEffect.Rise}
                        render={<p />}
                    >
                        {unbroken(text)}
                    </Enter>
                )}
                <Enter
                    className="mt-space-25-30 max-desktop:hidden"
                    effect={EntranceEffect.Rise}
                >
                    <OrderAction link={order} />
                </Enter>
            </div>
            <ul className="max-desktop:mt-2.75">
                {benefits.map((benefit) => (
                    <Benefit key={benefit} text={benefit} />
                ))}
            </ul>
        </Panel>
    );
}
