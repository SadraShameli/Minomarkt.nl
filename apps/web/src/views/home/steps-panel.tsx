import { EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import { SplitWords } from '~/components/motion/split-title';
import { Panel, PanelTone } from '~/components/page/panels';
import { StepList } from '~/components/page/step-list';
import type { ArticleSummary } from '~/server/content/articles';
import { ArticleRow } from '~/views/parts/article-row';

import type { HomeSteps } from './home-data';

const PANEL =
    'desktop:flex desktop:flex-col desktop:justify-center';

const TITLE =
    'text-[clamp(44px,7.7vw,116px)] leading-[0.88] font-extrabold tracking-[-0.03em] text-balance desktop:text-[clamp(48px,min(8vw,11.8svh),124px)] low:text-[min(8vw,11.6svh)] lowest:text-[min(8vw,9.2svh)]';

const ARTICLES = [
    'pt-6 desktop:pt-12',
    '[&_[data-slot=carousel-item]:nth-child(2)]:[--article-wait:120ms] [&_[data-slot=carousel-item]:nth-child(3)]:[--article-wait:240ms] [&_[data-slot=carousel-item]:nth-child(4)]:[--article-wait:360ms] [&_[data-slot=carousel-item]:nth-child(5)]:[--article-wait:480ms] [&_[data-slot=carousel-item]:nth-child(6)]:[--article-wait:600ms]',
    '[&_[data-slot=carousel-item]>a>:first-child]:in-entering:animate-[enter-unroll_1s_var(--ease-soft)_var(--article-wait,0ms)_backwards]',
    '[&_[data-slot=carousel-item]>a>:last-child]:in-entering:animate-[enter-move_700ms_var(--ease-soft)_calc(var(--article-wait,0ms)+250ms)_backwards]',
    '[&_[data-slot=button]]:in-entering:animate-[enter-pop_700ms_var(--ease-soft)_350ms_backwards] [&_[data-slot=button]+[data-slot=button]]:in-entering:[animation-delay:450ms]',
].join(' ');

export function StepsPanel({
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
        <Panel className={PANEL} isTall tone={PanelTone.Light}>
            {title !== '' && (
                <Enter
                    className={TITLE}
                    effect={EntranceEffect.Title}
                    render={<h2 />}
                >
                    <SplitWords>{title}</SplitWords>
                </Enter>
            )}
            {items.length > 0 && (
                <StepList
                    item={
                        <Enter
                            className="[--enter-y:90px]"
                            effect={EntranceEffect.Rise}
                            render={<li />}
                        />
                    }
                    steps={items}
                />
            )}
            <Enter className={ARTICLES}>
                <ArticleRow articles={articles.items} title={articles.title} />
            </Enter>
        </Panel>
    );
}
