import { isProblem } from '@minomarkt/shared/shapes/answers';
import { getTranslations } from 'next-intl/server';
import * as z from 'zod';

import { readPrivacyUrl } from '~/blocks/form/form';
import { NamedDrawing } from '~/components/drawings/named-drawing';
import { DrawingName } from '~/components/drawings/names';
import { TurningDrawing } from '~/components/drawings/turning-drawing';
import { beatsOf, EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import { OpeningLayout, PageOpening } from '~/components/page/page-opening';
import { Panel, Panels, PanelTone } from '~/components/page/panels';
import { PartMessages } from '~/components/part-messages';
import { PageAnchor } from '~/content/utilities/page-anchors';
import { PageBlock } from '~/content/utilities/screen-blocks';
import { RequestStart } from '~/features/requests';
import { readSettings } from '~/server/shop';
import { actionOf, actionsOf } from '~/views/parts/actions';
import { LinkValue, Words } from '~/views/parts/block-values';
import { DrawingList, PartValues } from '~/views/parts/drawing-list';
import { neededBlock, otherBlocks, shownPart } from '~/views/parts/page-blocks';
import { PanelTitle } from '~/views/parts/panel-title';
import {
    QuestionsLook,
    QuestionsPanel,
    readPageQuestions,
} from '~/views/parts/questions';
import { quotesOf } from '~/views/parts/quotes-of';
import { readPageBreadcrumb, trailOf } from '~/views/parts/read-trail';
import { Rest } from '~/views/parts/rest';
import { ReviewSlider } from '~/views/parts/review-slider';
import type { ViewProps } from '~/views/types';

import { Amounts } from './amounts';
import { CateringBar } from './catering-bar';
import { readPortions } from './read-portions';
import { RequestPanel } from './request-panel';
import { requestSteps } from './request-steps';

const PLATTER = [
    'relative -mx-gutter mb-4 h-[clamp(72px,calc(100svh-470px),min(88vw,400px))] shrink-0 [container-type:size] [--platter:min(88vw,400px,100cqh)]',
    'desktop:absolute desktop:top-26 desktop:end-gutter desktop:m-0 desktop:h-auto desktop:w-(--platter) desktop:[container-type:normal] desktop:[--platter:min(42vw,640px,100svh-346px)]',
    'low:top-25 low:[--platter:clamp(240px,100svh-306px,42vw)]',
    'narrow:[--platter:min(42vw,100svh-416px)] low:narrow:[--platter:clamp(240px,100svh-384px,42vw)]',
    'upright:top-auto upright:bottom-[292px]',
].join(' ');

const PLATTER_ON_PHONE =
    'max-desktop:absolute max-desktop:bottom-0 max-desktop:start-[calc(50%-var(--platter)/2)] max-desktop:w-(--platter)';

const Values = z.object({
    button: LinkValue,
    startText: Words,
    text: Words,
    title: Words,
});
const OccasionValues = z.object({ parts: PartValues, title: Words });
const RequestValues = z.object({
    first: Words,
    second: Words,
    text: Words,
    title: Words,
});
const ReviewValues = z.object({ button: LinkValue, title: Words });

function valuesOf<Shape extends z.ZodType>(
    part: unknown,
    shape: Shape,
): z.output<Shape> | null {
    const shown = shownPart(part);
    return shown === null ? null : shape.parse(shown);
}

export async function CateringView({ page, searchParams }: ViewProps) {
    const block = neededBlock(page.blocks, PageBlock.Catering);
    const { button, startText, text, title } = Values.parse(block);
    const occasions = valuesOf(block.occasions, OccasionValues);
    const request = valuesOf(block.request, RequestValues);
    const reviews = shownPart(block.reviews);

    const [answer, amounts, privacyUrl, questions, quotes, t, trail] =
        await Promise.all([
            readSettings(),
            readPortions(shownPart(block.amounts)),
            readPrivacyUrl(),
            readPageQuestions(shownPart(block.questions)),
            reviews === null ? [] : quotesOf(reviews),
            getTranslations('pages.catering'),
            readPageBreadcrumb(page).then(trailOf),
        ]);
    const settings = isProblem(answer) ? null : answer;
    const phone = settings?.company.phone ?? '';

    const start = request && {
        anchor: PageAnchor.CateringForm,
        title: startText || request.title || t('action'),
    };
    const actions = actionsOf([button]);
    const [platterBeat, startBeat] = beatsOf([
        EntranceEffect.Rise,
        EntranceEffect.Title,
        ...[text !== '', actions.length > 0]
            .filter(Boolean)
            .map(() => EntranceEffect.Rise),
        EntranceEffect.Rise,
        EntranceEffect.Form,
    ]).slice(-2);
    const reviewValues = valuesOf(block.reviews, ReviewValues);

    return (
        <>
            <Panels>
                <PageOpening
                    actions={actions}
                    bottom={
                        start && (
                            <PartMessages parts={['requests']}>
                                <RequestStart beat={startBeat} {...start} />
                            </PartMessages>
                        )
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
                    text={text}
                    title={title || page.title}
                    tone={PanelTone.Sand}
                    trail={trail}
                />
                {occasions && occasions.parts.length > 0 && (
                    <Panel>
                        <PanelTitle>{occasions.title}</PanelTitle>
                        <div className="mt-[11px] desktop:mt-12">
                            <DrawingList parts={occasions.parts} />
                        </div>
                    </Panel>
                )}
                {amounts && <Amounts {...amounts} />}
                {request && (
                    <RequestPanel
                        phone={phone}
                        privacyUrl={privacyUrl}
                        steps={requestSteps(
                            request,
                            settings?.company.address ?? null,
                            t,
                        )}
                        title={request.title}
                    />
                )}
                {questions && (
                    <QuestionsPanel
                        look={QuestionsLook.Catering}
                        part={questions}
                    />
                )}
                {reviewValues && quotes.length > 0 && (
                    <Panel tone={PanelTone.Sand}>
                        <ReviewSlider
                            googleUrl={settings?.reviews.googleUrl ?? ''}
                            link={actionOf(reviewValues.button)}
                            quotes={quotes}
                            title={reviewValues.title}
                        />
                    </Panel>
                )}
                <Rest
                    blocks={otherBlocks(page.blocks, [block])}
                    page={page}
                    searchParams={searchParams}
                />
            </Panels>
            {start && <CateringBar phone={phone} {...start} />}
        </>
    );
}
