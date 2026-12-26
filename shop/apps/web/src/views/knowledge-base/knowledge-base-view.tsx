import { Loupe } from '~/components/drawings/loupe';
import { EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import { ArrowLink } from '~/components/page/arrow-link';
import { OpeningLayout, PageOpening } from '~/components/page/page-opening';
import { Panel, Panels, PanelTone } from '~/components/page/panels';
import { BreadcrumbKind } from '~/features/findability';

import { Words } from '../parts/block-values';
import { openingOf } from '../parts/opening-of';
import { firstBlock, otherBlocks } from '../parts/page-blocks';
import { PanelTitle } from '../parts/panel-title';
import { readTrail } from '../parts/read-trail';
import { Rest } from '../parts/rest';
import type { ViewProps } from '../types';
import { ArticleList } from './article-list';
import { MovingLoupe } from './loupe';

const OPENING =
    'min-h-0 desktop:min-h-[460px] desktop:[@media(min-height:1101px)]:min-h-[460px] xl:min-h-[540px] xl:[@media(min-height:801px)]:min-h-[min(100svh-365px,540px)] xl:[@media(min-height:1101px)]:min-h-[540px] max-desktop:[&>[data-slot=opening-content]]:pb-[30px] desktop:[&>[data-slot=opening-content]]:pr-[calc(41%+48px)] [&_[data-slot=opening-text]]:max-w-none desktop:[&_[data-slot=opening-text]]:max-w-[44ch]';

const LOUPE =
    'absolute right-gutter bottom-[-42px] aspect-square w-[110px] max-desktop:pointer-events-none desktop:top-[182px] desktop:bottom-[-46px] desktop:max-h-[42vw] desktop:w-auto desktop:max-w-[42vw] [&_svg]:block [&_svg]:size-full [&_svg]:overflow-visible';

const LINK =
    'mt-4 desktop:relative desktop:mt-10 desktop:flex desktop:w-fit desktop:[:has([data-slot=pagination])+&]:-mt-[46px]';

export async function KnowledgeBaseView({ page, searchParams }: ViewProps) {
    const { address, blocks, title } = page;
    const hero = firstBlock(blocks, 'shop-hero');
    const articles = firstBlock(blocks, 'knowledge-base');
    const opening = openingOf(hero, page);
    const trail = await readTrail({
        above: [],
        current: { address, name: title },
        kind: BreadcrumbKind.Page,
    });

    return (
        <Panels>
            <PageOpening
                after={() => (
                    <MovingLoupe className={LOUPE}>
                        <Loupe />
                    </MovingLoupe>
                )}
                className={OPENING}
                layout={OpeningLayout.Plain}
                text={opening.text}
                title={opening.title}
                tone={PanelTone.Dark}
                trail={trail}
            />
            <Panel>
                <PanelTitle className="mb-5 desktop:mb-8">
                    {Words.parse(articles?.title)}
                </PanelTitle>
                <ArticleList address={address} searchParams={searchParams} />
                {opening.actions.map((action) => (
                    <Enter
                        className={LINK}
                        effect={EntranceEffect.Rise}
                        key={action.url}
                        render={<ArrowLink link={action} />}
                    />
                ))}
            </Panel>
            <Rest
                blocks={otherBlocks(blocks, [hero, articles])}
                page={page}
                searchParams={searchParams}
                tone={PanelTone.Sand}
            />
        </Panels>
    );
}
