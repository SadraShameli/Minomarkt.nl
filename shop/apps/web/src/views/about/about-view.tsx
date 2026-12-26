import * as z from 'zod';

import { QuestionList } from '~/blocks/accordion/accordion';
import { SliderQuote } from '~/blocks/slider-quote/slider-quote';
import { ShopMap } from '~/components/map/shop-map';
import { EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import { ArrowLink } from '~/components/page/arrow-link';
import { OpeningLayout, PageOpening } from '~/components/page/page-opening';
import { Panel, Panels, PanelTone } from '~/components/page/panels';
import { aboutPageNode } from '~/features/findability';
import type { ContentBlock } from '~/server/content';

import { anchorsOf } from '../anchors';
import { Words } from '../parts/block-values';
import { DrawingList, PartValues } from '../parts/drawing-list';
import { InformationPage } from '../parts/information-page';
import { openingOf } from '../parts/opening-of';
import { OpeningPhoto } from '../parts/opening-photo';
import { firstBlock, otherBlocks } from '../parts/page-blocks';
import { PanelText } from '../parts/panel-text';
import { PanelTitle } from '../parts/panel-title';
import { galleryOf, PhotoStrip } from '../parts/photo-strip';
import { type PageQuestions, readPageQuestions } from '../parts/questions';
import { quotesOf } from '../parts/quotes-of';
import { Rest } from '../parts/rest';
import {
    readVisit,
    type Visit,
    VisitDetails,
    VisitHours,
    VisitWords,
} from '../parts/visit';
import { BlockPlace, type ViewProps } from '../types';
import { Collage, COLLAGE_PHOTOS } from './collage';

const OfferValues = z.object({ parts: PartValues, title: Words });

function OfferPanel({ block }: { readonly block: ContentBlock }) {
    const { parts, title } = OfferValues.parse(block);

    return (
        parts.length > 0 && (
            <Panel>
                <PanelTitle>{title}</PanelTitle>
                <div className="mt-[11px] desktop:mt-12">
                    <DrawingList parts={parts} />
                </div>
            </Panel>
        )
    );
}

function QuestionsPart({
    id,
    part: { link, questions, text, title },
}: {
    readonly id: string | undefined;
    readonly part: PageQuestions;
}) {
    return (
        <Panel
            className="grid grid-cols-[minmax(0,1fr)] gap-4 desktop:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] desktop:items-start desktop:gap-x-20 desktop:gap-y-8 narrow:grid-cols-[minmax(0,1fr)]"
            id={id}
        >
            <div>
                <PanelTitle>{title}</PanelTitle>
                <PanelText text={text} />
                {link && (
                    <Enter
                        className="mt-1 w-fit desktop:mt-4"
                        effect={EntranceEffect.Rise}
                    >
                        <ArrowLink link={link} />
                    </Enter>
                )}
            </div>
            <QuestionList questions={questions} />
        </Panel>
    );
}

function VisitPanel({
    id,
    visit,
}: {
    readonly id: string | undefined;
    readonly visit: Visit;
}) {
    return (
        <Panel
            className="grid grid-cols-[minmax(0,1fr)] gap-4 desktop:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] desktop:items-center desktop:gap-x-16 desktop:gap-y-10 narrow:grid-cols-[minmax(0,1fr)]"
            id={id}
            tone={PanelTone.Light}
        >
            <div>
                <VisitWords visit={visit} />
                <VisitDetails
                    className="mt-4 mb-[21px] desktop:mt-7 desktop:mb-8 narrow:grid-cols-[repeat(3,max-content)]"
                    visit={visit}
                />
                <VisitHours hours={visit.hours} isWhite />
            </div>
            {visit.hasMap && (
                <div className="desktop:-order-1 narrow:order-none">
                    <ShopMap />
                </div>
            )}
        </Panel>
    );
}

export async function AboutView({ page, searchParams }: ViewProps) {
    const { blocks } = page;
    const hero = firstBlock(blocks, 'shop-hero');
    const offer = firstBlock(blocks, 'split-icon');
    const photos = firstBlock(blocks, 'photo-gallery');
    const reviews = firstBlock(blocks, 'slider-quote');
    const accordion = firstBlock(blocks, 'accordion');
    const map = firstBlock(blocks, 'google-map');
    const anchors = anchorsOf(page);
    const opening = openingOf(hero, page);
    const gallery = galleryOf(photos);
    const [questions, quotes, visit] = await Promise.all([
        readPageQuestions(accordion),
        reviews ? quotesOf(reviews) : [],
        readVisit(map),
    ]);

    return (
        <>
            <InformationPage makeNode={aboutPageNode} page={page} />
            <Panels>
                <PageOpening
                    actions={opening.actions}
                    layout={OpeningLayout.Framed}
                    photo={
                        opening.photo && (
                            <OpeningPhoto
                                photo={opening.photo}
                                title={opening.title}
                            />
                        )
                    }
                    text={opening.text}
                    title={opening.title}
                />
                {offer && <OfferPanel block={offer} />}
                {gallery && (
                    <Panel tone={PanelTone.Dark}>
                        {gallery.photos.length === COLLAGE_PHOTOS ? (
                            <Collage gallery={gallery} />
                        ) : (
                            <PhotoStrip gallery={gallery} />
                        )}
                    </Panel>
                )}
                {reviews && quotes.length > 0 && (
                    <Panel tone={PanelTone.Sand}>
                        <SliderQuote
                            block={reviews}
                            page={page}
                            place={BlockPlace.Part}
                            searchParams={searchParams}
                        />
                    </Panel>
                )}
                {accordion && questions && (
                    <QuestionsPart
                        id={anchors.get(accordion.id)}
                        part={questions}
                    />
                )}
                <Rest
                    blocks={otherBlocks(blocks, [
                        hero,
                        offer,
                        photos,
                        reviews,
                        accordion,
                        map,
                    ])}
                    page={page}
                    searchParams={searchParams}
                    tone={PanelTone.Sand}
                />
                {map && visit && (
                    <VisitPanel id={anchors.get(map.id)} visit={visit} />
                )}
            </Panels>
        </>
    );
}
