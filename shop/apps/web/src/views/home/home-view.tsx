import { captureException } from '@sentry/nextjs';
import { draftMode } from 'next/headers';

import {
    Alert,
    AlertContent,
    AlertDescription,
    AlertTitle,
} from '~/components/ui/alert';
import { blocks as knownBlocks } from '~/content/lists/made';
import { type OpenPage, readPageLinks } from '~/server/content';

import { otherBlocks } from '../parts/page-blocks';
import { PlainView } from '../plain/plain-view';
import type { ViewProps } from '../types';
import { CateringLayer } from './catering-layer';
import { DishShow } from './dishes/dish-show';
import { type HomeData, homeBlocks, readHomeData } from './home-data';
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
    page: { blocks },
}: {
    readonly page: OpenPage;
}) {
    if (!(await draftMode()).isEnabled) {
        return null;
    }
    const { catering } = await readPageLinks();
    const placed = Object.values(homeBlocks(blocks, catering));
    const others = otherBlocks(blocks, placed);

    return (
        others.length > 0 && (
            <div className="fixed bottom-4 left-4 z-40 print:hidden">
                <Alert variant="info">
                    <AlertContent>
                        {others.map(({ blockType, id }) => (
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

export function HomeLayers({ home }: { readonly home: HomeData }) {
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

export async function HomeView(props: ViewProps) {
    const home = await readHomeData(props.page);
    if (home === null) {
        captureException(
            new Error('The home page has no block of its design'),
        );

        return <PlainView {...props} />;
    }

    return (
        <>
            {home.groups.length === 0 && (
                <h1 className="sr-only">{home.title}</h1>
            )}
            <HomeLayers home={home} />
            <BlocksWithoutPlace page={props.page} />
        </>
    );
}
