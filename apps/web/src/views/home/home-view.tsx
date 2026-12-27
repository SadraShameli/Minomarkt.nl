import './dishes/dish-room.css';

import { draftMode } from 'next/headers';

import {
    Alert,
    AlertContent,
    AlertDescription,
    AlertTitle,
} from '~/components/ui/alert';
import { blocks as knownBlocks } from '~/content/lists/blocks';
import { PageBlock } from '~/content/utilities/screen-blocks';
import type { ContentBlock } from '~/server/content-view';
import { neededBlock, otherBlocks } from '~/views/parts/page-blocks';
import type { ViewProps } from '~/views/types';

import { CateringLayer } from './catering-layer';
import { DishShow } from './dishes/on-demand';
import { type HomeData, readHomeData } from './home-data';
import { LayerStack } from './layer-stack';
import { FIRST_PANEL, LayerPlace, PANEL_MARK } from './layers';
import { ReviewsLayer } from './reviews-layer';
import { ShopLayer } from './shop-layer';
import { StepsLayer } from './steps-layer';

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

function HomeLayers({ home }: { readonly home: HomeData }) {
    const [firstGroup, ...otherGroups] = home.groups;

    return (
        <LayerStack>
            {firstGroup && (
                <LayerPlace id={FAVOURITES_ANCHOR}>
                    <DishShow
                        className={FIRST_PANEL}
                        depositMode={home.depositMode}
                        groups={[firstGroup, ...otherGroups]}
                        title={home.title}
                        {...PANEL_MARK}
                    />
                </LayerPlace>
            )}
            <ShopLayer shop={home.shop} />
            {home.catering && <CateringLayer catering={home.catering} />}
            {home.reviews && <ReviewsLayer reviews={home.reviews} />}
            <StepsLayer articles={home.articles} steps={home.steps} />
        </LayerStack>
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
            <HomeLayers home={home} />
            <BlocksWithoutPlace blocks={otherBlocks(blocks, [block])} />
        </>
    );
}
