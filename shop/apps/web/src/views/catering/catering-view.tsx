import { isProblem } from '@minomarkt/shared/shapes/answers';
import { FormKind } from '@minomarkt/shared/values/requests';
import * as z from 'zod';

import { readPrivacyUrl } from '~/blocks/form/form';
import { readPortions } from '~/blocks/form/portions';
import { DrawingName } from '~/components/drawings/names';
import { TurningDrawing } from '~/components/drawings/turning-drawing';
import { beatsOf, EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import { OpeningLayout, PageOpening } from '~/components/page/page-opening';
import { Panel, Panels, PanelTone } from '~/components/page/panels';
import { RequestStart } from '~/features/requests';
import type { ContentBlock } from '~/server/content';
import { readSettings } from '~/server/shop';

import { anchorsOf } from '../anchors';
import { actionOf } from '../parts/actions';
import { LinkValue, Words } from '../parts/block-values';
import { DrawingList, PartValues } from '../parts/drawing-list';
import { NamedDrawing } from '../parts/named-drawing';
import { openingOf } from '../parts/opening-of';
import { firstBlock, otherBlocks } from '../parts/page-blocks';
import { PanelTitle } from '../parts/panel-title';
import {
    QuestionsLook,
    QuestionsPanel,
    readPageQuestions,
} from '../parts/questions';
import { quotesOf } from '../parts/quotes-of';
import { readPageBreadcrumb, trailOf } from '../parts/read-trail';
import { Rest } from '../parts/rest';
import { ReviewSlider } from '../parts/review-slider';
import type { ViewProps } from '../types';
import { Amounts } from './amounts';
import { CateringBar } from './catering-bar';
import { RequestPanel, UNNAMED } from './request-panel';
import { requestSteps } from './request-steps';

const PLATTER = [
    'relative -mx-gutter mb-4 h-[clamp(72px,calc(100svh-470px),min(88vw,400px))] shrink-0 [container-type:size] [--platter:min(88vw,400px,100cqh)]',
    'desktop:absolute desktop:top-26 desktop:right-gutter desktop:m-0 desktop:h-auto desktop:w-(--platter) desktop:[container-type:normal] desktop:[--platter:min(42vw,640px,100svh-346px)]',
    'low:top-25 low:[--platter:clamp(240px,100svh-306px,42vw)]',
    'narrow:[--platter:min(42vw,100svh-416px)] low:narrow:[--platter:clamp(240px,100svh-384px,42vw)]',
    'upright:top-auto upright:bottom-[292px]',
].join(' ');

const PLATTER_ON_PHONE =
    'max-desktop:absolute max-desktop:bottom-0 max-desktop:left-[calc(50%-var(--platter)/2)] max-desktop:w-(--platter)';

const FormValues = z.object({
    amountsArticle: z
        .object({
            address: z.string().nullable(),
            id: z.string(),
            name: z.string(),
        })
        .nullish(),
    amountsTitle: Words,
    form: z.enum(FormKind).nullish(),
    portions: z
        .array(
            z.object({
                advice: Words,
                dish: z.string().nullish(),
                name: z.string(),
            }),
        )
        .nullish(),
    text: Words,
    title: Words,
});

const OccasionValues = z.object({ parts: PartValues, title: Words });
const ReviewValues = z.object({ button: LinkValue, title: Words });

function valuesOf<Shape extends z.ZodType>(
    block: ContentBlock | null,
    shape: Shape,
): z.output<Shape> | null {
    return block === null ? null : shape.parse(block);
}

export async function CateringView({ page, searchParams }: ViewProps) {
    const { blocks } = page;
    const hero = firstBlock(blocks, 'shop-hero');
    const occasions = firstBlock(blocks, 'split-icon');
    const form = firstBlock(blocks, 'form');
    const questions = firstBlock(blocks, 'accordion');
    const reviews = firstBlock(blocks, 'slider-quote');
    const formValues = valuesOf(form, FormValues);
    const kind = formValues?.form;
    const request =
        formValues && kind && kind !== FormKind.Newsletter
            ? { ...formValues, form: kind }
            : null;

    const [answer, amounts, privacyUrl, pageQuestions, quotes, trail] =
        await Promise.all([
            readSettings(),
            request && readPortions(request),
            readPrivacyUrl(),
            readPageQuestions(questions),
            reviews === null ? [] : quotesOf(reviews),
            readPageBreadcrumb(page).then(trailOf),
        ]);
    const settings = isProblem(answer) ? null : answer;
    const phoneUrl = settings?.company.phone
        ? `tel:${settings.company.phone}`
        : null;

    const anchors = anchorsOf(page);
    const idOf = (block: ContentBlock | null) =>
        block === null ? undefined : anchors.get(block.id);
    const opening = openingOf(hero, page);
    const anchor = idOf(form);
    const toForm = opening.actions.find(({ url }) => url === `#${anchor}`);
    const start =
        request?.form === FormKind.Catering && anchor
            ? {
                  anchor,
                  title: toForm?.title || request.title || UNNAMED,
              }
            : null;
    const actions = start
        ? opening.actions.filter((action) => action !== toForm)
        : opening.actions;
    const [platterBeat, startBeat] = beatsOf([
        EntranceEffect.Rise,
        EntranceEffect.Title,
        ...[opening.text !== '', actions.length > 0]
            .filter(Boolean)
            .map(() => EntranceEffect.Rise),
        EntranceEffect.Rise,
        EntranceEffect.Form,
    ]).slice(-2);
    const shownOccasions = valuesOf(occasions, OccasionValues);
    const reviewValues = valuesOf(reviews, ReviewValues);

    return (
        <>
            <Panels>
                <PageOpening
                    actions={actions}
                    bottom={
                        start && <RequestStart beat={startBeat} {...start} />
                    }
                    layout={OpeningLayout.Split}
                    picture={
                        <Enter
                            aria-hidden
                            beat={platterBeat}
                            className={PLATTER}
                            effect={EntranceEffect.Rise}
                        >
                            <TurningDrawing className={PLATTER_ON_PHONE}>
                                <NamedDrawing name={DrawingName.Platter} />
                            </TurningDrawing>
                        </Enter>
                    }
                    text={opening.text}
                    title={opening.title}
                    tone={PanelTone.Sand}
                    trail={trail}
                />
                {shownOccasions && shownOccasions.parts.length > 0 && (
                    <Panel id={idOf(occasions)}>
                        <PanelTitle>{shownOccasions.title}</PanelTitle>
                        <div className="mt-[11px] desktop:mt-12">
                            <DrawingList parts={shownOccasions.parts} />
                        </div>
                    </Panel>
                )}
                {amounts && <Amounts {...amounts} />}
                {request && (
                    <RequestPanel
                        phoneUrl={phoneUrl}
                        privacyUrl={privacyUrl}
                        request={{
                            anchor,
                            form: request.form,
                            title: request.title,
                        }}
                        steps={requestSteps(
                            request.text,
                            settings?.company.address ?? null,
                        )}
                    />
                )}
                {pageQuestions && (
                    <QuestionsPanel
                        id={idOf(questions)}
                        look={QuestionsLook.Catering}
                        part={pageQuestions}
                    />
                )}
                {reviewValues && quotes.length > 0 && (
                    <Panel id={idOf(reviews)} tone={PanelTone.Sand}>
                        <ReviewSlider
                            googleUrl={settings?.reviews.googleUrl ?? ''}
                            link={actionOf(reviewValues.button)}
                            quotes={quotes}
                            title={reviewValues.title}
                        />
                    </Panel>
                )}
                <Rest
                    blocks={otherBlocks(blocks, [
                        hero,
                        occasions,
                        request && form,
                        questions,
                        reviews,
                    ])}
                    page={page}
                    searchParams={searchParams}
                />
            </Panels>
            {start && <CateringBar phoneUrl={phoneUrl} {...start} />}
        </>
    );
}
