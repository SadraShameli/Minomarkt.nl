import './dishes/dish-room.css';

import { draftMode } from 'next/headers';

import { NamedDrawing } from '~/components/drawings/named-drawing';
import { Panels } from '~/components/page/panels';
import {
    Alert,
    AlertContent,
    AlertDescription,
    AlertTitle,
} from '~/components/ui/alert';
import { blocks as knownBlocks } from '~/content/lists/blocks';
import { PageBlock } from '~/content/utilities/screen-blocks';
import { MenuNowPlace } from '~/features/menu';
import { OffersStrip, StripLook } from '~/features/offers';
import type { ContentBlock } from '~/server/content-view';
import { neededBlock, otherBlocks } from '~/views/parts/page-blocks';
import type { ViewProps } from '~/views/types';

import { CateringPanel } from './catering-panel';
import { DealsPanel } from './deals-panel';
import { type HomeData, readHomeData } from './home-data';
import { DishShow } from './on-demand';
import { ReviewsPanel } from './reviews-panel';
import { ShopPanel } from './shop-panel';
import { StepsPanel } from './steps-panel';

const FAVOURITES_ANCHOR = 'favorieten';

function nameOf(slug: string): string {
    const name = knownBlocks.find((block) => block.slug === slug)?.labels
        ?.singular;

    return typeof name === 'string' ? name : slug;
}

async function BlocksWithoutPlace({
    blocks,
}: {
    readonly blocks: readonly ContentBlock[];
}) {
    if (!(await draftMode()).isEnabled) {
        return null;
    }

    return (
        blocks.length > 0 && (
            <div className="fixed start-4 bottom-4 z-40 print:hidden">
                <Alert variant="info">
                    <AlertContent>
                        {blocks.map(({ blockType, id }) => (
                            <div key={id}>
                                <AlertTitle>{nameOf(blockType)}</AlertTitle>
                                <AlertDescription>
                                    Dit blok staat niet op de homepagina.
                                </AlertDescription>
                            </div>
                        ))}
                    </AlertContent>
                </Alert>
            </div>
        )
    );
}

function HomePanels({ home }: { readonly home: HomeData }) {
    const [firstGroup, ...otherGroups] = home.groups;

    return (
        <Panels>
            {firstGroup && (
                <MenuNowPlace>
                    <DishShow
                        depositMode={home.depositMode}
                        drawings={home.groups.map(({ drawing, key }) => (
                            <NamedDrawing key={key} name={drawing} />
                        ))}
                        groups={[firstGroup, ...otherGroups]}
                        id={FAVOURITES_ANCHOR}
                        title={home.title}
                    />
                </MenuNowPlace>
            )}
            <OffersStrip look={StripLook.Rail} />
            <DealsPanel cards={home.deals} />
            <ShopPanel shop={home.shop} />
            {home.catering && <CateringPanel catering={home.catering} />}
            {home.reviews && <ReviewsPanel reviews={home.reviews} />}
            <StepsPanel articles={home.articles} steps={home.steps} />
        </Panels>
    );
}

export async function HomeView({ page: { blocks, title } }: ViewProps) {
    const block = neededBlock(blocks, PageBlock.Home);
    const home = await readHomeData(block, title);

    return (
        <>
            {home.groups.length === 0 && (
                <h1 className="sr-only">{home.title}</h1>
            )}
            <HomePanels home={home} />
            <BlocksWithoutPlace blocks={otherBlocks(blocks, [block])} />
        </>
    );
}
