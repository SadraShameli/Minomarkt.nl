import { EntranceEffect } from '~/components/motion/effects';
import { SplitWords } from '~/components/motion/split-title';
import { StepList } from '~/components/page/step-list';
import type { ArticleSummary } from '~/server/content/articles';
import { ArticleRow } from '~/views/parts/article-row';

import type { HomeSteps } from './home-data';
import { LayerReveal } from './layer-reveal';
import { Layer } from './layers';

const PANEL =
    'bg-primary-100 desktop:flex desktop:flex-col desktop:justify-center low:pt-[108px] lowest:pt-[100px] lowest:pb-[132px]';

const TITLE =
    'text-[clamp(44px,7.7vw,116px)] leading-[0.88] font-extrabold tracking-[-0.03em] text-balance desktop:text-[clamp(48px,min(8vw,11.8svh),124px)] low:text-[min(8vw,11.6svh)] lowest:text-[min(8vw,9.2svh)]';

const DRAWINGS = [
    '[&_[data-movement]>svg]:in-entering:animate-reveal-drawing',
    '[&_[data-movement=cut-pizza]>svg]:[--drawing-from:rotate(-70deg)_scale(0.8)] [&_[data-movement=cut-pizza]>svg]:[--drawing-time:900ms] [&_[data-movement=cut-pizza]>svg]:[--drawing-wait:0ms]',
    '[&_[data-movement=clock]>svg]:[--drawing-from:scale(0.7)] [&_[data-movement=clock]>svg]:[--drawing-time:600ms] [&_[data-movement=clock]>svg]:[--drawing-wait:400ms]',
    '[&_[data-movement=bag]>svg]:origin-bottom [&_[data-movement=bag]>svg]:[--drawing-from:translateY(24px)_scale(0.9,0.7)] [&_[data-movement=bag]>svg]:[--drawing-wait:700ms]',
    '[&_:is([data-part=slice],[data-part=hour],[data-part=minute],[data-part=receipt])]:in-entering:animate-reveal-drawing',
    '[&_[data-part=slice]]:[--drawing-from:translate(-9px,9px)] [&_[data-part=slice]]:[--drawing-seen:1] [&_[data-part=slice]]:[--drawing-time:600ms] [&_[data-part=slice]]:[--drawing-wait:600ms]',
    '[&_:is([data-part=hour],[data-part=minute])]:origin-[80px_80px] [&_:is([data-part=hour],[data-part=minute])]:[--drawing-ease:cubic-bezier(0.4,0,0.15,1)] [&_:is([data-part=hour],[data-part=minute])]:[--drawing-seen:1] [&_:is([data-part=hour],[data-part=minute])]:[--drawing-time:1500ms] [&_:is([data-part=hour],[data-part=minute])]:[--drawing-wait:550ms]',
    '[&_[data-part=hour]]:[--drawing-from:rotate(-180deg)] [&_[data-part=minute]]:[--drawing-from:rotate(-2160deg)]',
    '[&_[data-part=receipt]]:[--drawing-from:translateY(16px)] [&_[data-part=receipt]]:[--drawing-seen:0] [&_[data-part=receipt]]:[--drawing-time:500ms] [&_[data-part=receipt]]:[--drawing-wait:1200ms]',
].join(' ');

const ARTICLES = [
    '[&_[data-slot=carousel-item]:nth-child(2)]:[--article-wait:120ms] [&_[data-slot=carousel-item]:nth-child(3)]:[--article-wait:240ms] [&_[data-slot=carousel-item]:nth-child(4)]:[--article-wait:360ms] [&_[data-slot=carousel-item]:nth-child(5)]:[--article-wait:480ms] [&_[data-slot=carousel-item]:nth-child(6)]:[--article-wait:600ms]',
    '[&_[data-slot=carousel-item]>a>:first-child]:in-entering:animate-[enter-unroll_1s_var(--ease-soft)_var(--article-wait,0ms)_backwards]',
    '[&_[data-slot=carousel-item]>a>:last-child]:in-entering:animate-[enter-move_700ms_var(--ease-soft)_calc(var(--article-wait,0ms)+250ms)_backwards]',
    '[&_[data-slot=button]]:in-entering:animate-[enter-pop_700ms_var(--ease-soft)_350ms_backwards] [&_[data-slot=button]+[data-slot=button]]:in-entering:[animation-delay:450ms]',
].join(' ');

export function StepsLayer({
    articles,
    steps: { items, title },
}: {
    readonly articles: {
        readonly items: readonly ArticleSummary[];
        readonly title: string;
    };
    readonly steps: HomeSteps;
}) {
    if (items.length === 0 && articles.items.length === 0) {
        return null;
    }

    return (
        <Layer className={PANEL}>
            {title !== '' && (
                <LayerReveal
                    className={TITLE}
                    effect={EntranceEffect.Title}
                    render={<h2 />}
                >
                    <SplitWords>{title}</SplitWords>
                </LayerReveal>
            )}
            {items.length > 0 && (
                <StepList
                    className={DRAWINGS}
                    item={
                        <LayerReveal
                            className="[--enter-y:90px]"
                            effect={EntranceEffect.Rise}
                            render={<li />}
                        />
                    }
                    steps={items}
                />
            )}
            <LayerReveal className={ARTICLES}>
                <ArticleRow articles={articles.items} title={articles.title} />
            </LayerReveal>
        </Layer>
    );
}
