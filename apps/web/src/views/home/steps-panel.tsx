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
            <Enter className="pt-6 desktop:pt-12">
                <ArticleRow articles={articles.items} title={articles.title} />
            </Enter>
        </Panel>
    );
}
