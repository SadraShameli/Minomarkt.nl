import { DrawingName } from '~/components/drawings/names';
import { EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import { SplitTitle } from '~/components/motion/split-title';
import { Panel } from '~/components/page/panels';
import {
    AccountDrawing,
    DrawingShadow,
} from '~/features/account/frame/account-drawing';
import { ACCOUNT_HEADING } from '~/features/account/frame/account-frame';
import { cn } from '~/lib/utils';

const POINTS = {
    drawing: DrawingName.Coin,
    text: 'Spaar Mino Punten met elke bestelling en wissel ze in voor korting.',
    title: 'Mino Punten',
};

const BENEFITS = [
    {
        drawing: DrawingName.Heart,
        text: 'Bewaar je favoriete gerechten om ze later snel terug te vinden en te bestellen.',
        title: 'Verlanglijst',
    },
    {
        drawing: DrawingName.House,
        text: 'Bewaar meerdere adressen om sneller af te rekenen.',
        title: 'Adressen',
    },
];

export function Benefits({ showsPoints }: { readonly showsPoints: boolean }) {
    return (
        <Panel>
            <SplitTitle className={cn(ACCOUNT_HEADING, 'mb-5 desktop:mb-26')}>
                Met een account
            </SplitTitle>
            <ul className="grid gap-[11px] desktop:auto-cols-fr desktop:grid-flow-col desktop:gap-5">
                {[...(showsPoints ? [POINTS] : []), ...BENEFITS].map(
                    ({ drawing, text, title }) => (
                        <Enter
                            className="grid grid-cols-[var(--spacing-size-62-72)_minmax(0,1fr)] items-center gap-x-space-16-18 rounded-[24px] bg-primary-100 p-4 text-[16px] leading-[1.35] desktop:block desktop:rounded-[32px] desktop:px-7 desktop:pt-0 desktop:pb-7 desktop:text-[20px] desktop:leading-[1.45]"
                            data-drawing-area=""
                            effect={EntranceEffect.Card}
                            key={title}
                            render={<li />}
                        >
                            <AccountDrawing
                                className="row-span-2 desktop:-mt-12 desktop:mb-6 [&_svg]:h-14 [&_svg]:w-[62px] desktop:[&_svg]:h-32 desktop:[&_svg]:w-auto"
                                name={drawing}
                                shadow={DrawingShadow.Small}
                            />
                            <h3 className="mb-1 text-[23px] leading-none font-extrabold tracking-[-0.02em] desktop:mb-2.5 desktop:text-[34px] narrow:text-[26px]">
                                {title}
                            </h3>
                            <p className="text-balance">{text}</p>
                        </Enter>
                    ),
                )}
            </ul>
        </Panel>
    );
}
