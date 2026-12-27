import { FormKind } from '@minomarkt/shared/values/requests';
import * as z from 'zod';

import { FormCard } from '~/blocks/form/form';
import { routeAddress, ShopMap } from '~/components/map/shop-map';
import { beatsOf, EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import { ArrowLink } from '~/components/page/arrow-link';
import {
    ContactDetails,
    ContactPart,
} from '~/components/page/contact-details';
import { type PageAction, PageActions } from '~/components/page/page-actions';
import { OpeningStatus } from '~/components/page/opening-status';
import { OpeningLayout, PageOpening } from '~/components/page/page-opening';
import { Panel, Panels, PanelTone } from '~/components/page/panels';
import type { TrailLink } from '~/components/page/trail';
import { unbroken } from '~/lib/unbroken';
import type { ContentBlock } from '~/server/content';
import { readSettings, readStatus } from '~/server/shop';

import { anchorsOf } from '../anchors';
import { actionOf } from '../parts/actions';
import { LinkValue, Words } from '../parts/block-values';
import { openingOf, type OpeningWords } from '../parts/opening-of';
import { firstBlock, otherBlocks } from '../parts/page-blocks';
import { PanelText } from '../parts/panel-text';
import { PanelTitle } from '../parts/panel-title';
import {
    QuestionsLook,
    QuestionsPanel,
    readPageQuestions,
} from '../parts/questions';
import { readPageBreadcrumb, trailOf } from '../parts/read-trail';
import { Rest } from '../parts/rest';
import { answerOrNull } from '../parts/shop-answer';
import {
    readVisit,
    StoreStatus,
    type Visit,
    VisitHours,
    VisitWords,
} from '../parts/visit';
import type { ViewProps } from '../types';
import { contactOptions, otherActions } from './contact-options';
import { OptionList } from './option-list';

const CompanyValues = z.object({ button: LinkValue, title: Words });
const FormValues = z.object({
    form: z.enum(FormKind).nullable(),
    text: Words,
    title: Words,
});

const COMPANY_PARTS = [
    ContactPart.Address,
    ContactPart.Phone,
    ContactPart.Email,
    ContactPart.Registration,
] as const;

const OPENING = [
    'min-h-0 desktop:min-h-0 desktop:pb-9 desktop:[@media(min-height:1101px)]:min-h-0 low:pb-6 lowest:pb-3',
    'desktop:[&>[data-slot=opening-content]]:grid desktop:[&>[data-slot=opening-content]]:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] desktop:[&>[data-slot=opening-content]]:items-start desktop:[&>[data-slot=opening-content]]:gap-x-16 desktop:[&>[data-slot=opening-content]>nav]:col-span-full narrow:[&>[data-slot=opening-content]]:gap-x-8 tablet:[&>[data-slot=opening-content]]:grid-cols-2',
    '[&_[data-slot=opening-introduction]]:mt-space-12 smallest:[&_[data-slot=opening-introduction]]:mt-2 desktop:[&_[data-slot=opening-introduction]]:mt-2.5',
    'max-[349px]:[@media(max-height:600px)]:[&_[data-slot=opening-text]]:hidden',
].join(' ');

const STATUS =
    'narrow:[&>span+span]:basis-full max-[349px]:[&>span+span]:basis-full';
const FIRST_STATUS =
    '[[data-slot=opening-text]+div>&]:mt-3 smallest:[[data-slot=opening-text]+div>&]:mt-2 desktop:[[data-slot=opening-text]+div>&]:mt-5';
const LINKS =
    'mt-3.5 short:mt-[11px] desktop:col-span-full desktop:mt-5 lowest:mt-0.5 [&_a[href*="#"]>svg]:rotate-90';

async function ContactOpening({
    optionsTitle,
    opening: { actions, text, title },
    trail,
}: {
    readonly opening: OpeningWords;
    readonly optionsTitle: string;
    readonly trail: readonly TrailLink[];
}) {
    const [settings, status] = await Promise.all([
        readSettings().then(answerOrNull),
        readStatus().then(answerOrNull),
    ]);
    const options = settings
        ? contactOptions(
              settings.company,
              routeAddress(settings.keys),
              actions,
          )
        : [];
    const links = settings ? otherActions(actions) : actions;
    const statuses =
        status === null
            ? []
            : [
                  <OpeningStatus
                      className={`mt-1 desktop:mt-2.5 ${STATUS} ${FIRST_STATUS}`}
                      days={status.pickupHours}
                      key="pickup"
                      now={status.now}
                      otherDays={status.otherDays}
                  />,
                  <StoreStatus
                      className={`mt-1 desktop:mt-2.5 ${STATUS}`}
                      key="store"
                      status={status}
                  />,
              ];

    return (
        <PageOpening
            after={(firstBeat) => {
                const beats = beatsOf([
                    ...options.map(() => EntranceEffect.Card),
                    EntranceEffect.Rise,
                ]).map((beat) => firstBeat + beat);
                return (
                    <>
                        {optionsTitle && (
                            <h2 className="sr-only">
                                {unbroken(optionsTitle)}
                            </h2>
                        )}
                        <OptionList beats={beats} options={options} />
                        <OtherLinks beat={beats.at(-1)} links={links} />
                    </>
                );
            }}
            className={OPENING}
            introduction={statuses}
            layout={OpeningLayout.Plain}
            text={text}
            title={title}
            tone={PanelTone.Warm}
            trail={trail}
        />
    );
}

function OtherLinks({
    beat,
    links,
}: {
    readonly beat: number | undefined;
    readonly links: readonly PageAction[];
}) {
    return (
        links.length > 0 && (
            <Enter beat={beat} className={LINKS} effect={EntranceEffect.Rise}>
                <PageActions actions={links} />
            </Enter>
        )
    );
}

async function CompanyPart({ block }: { readonly block: ContentBlock }) {
    const settings = answerOrNull(await readSettings());
    const about = actionOf(CompanyValues.parse(block).button);
    if (!settings && !about) {
        return null;
    }

    return (
        <div className="grid gap-3 border-t-2 border-primary-200 pt-4 desktop:col-span-full desktop:flex desktop:flex-wrap desktop:items-start desktop:justify-between desktop:gap-x-12 desktop:gap-y-5 desktop:pt-8">
            {settings && (
                <Enter effect={EntranceEffect.Rise}>
                    <ContactDetails
                        className="grid-cols-[max-content_minmax(0,1fr)] gap-x-[clamp(8px,calc(100vw-312px),var(--spacing-space-48))] desktop:flex desktop:flex-wrap desktop:gap-x-[clamp(36px,5vw,80px)] desktop:gap-y-5 desktop:*:w-auto"
                        company={settings.company}
                        parts={COMPANY_PARTS}
                    />
                </Enter>
            )}
            {about && (
                <ArrowLink
                    className="justify-self-start desktop:mt-4"
                    link={about}
                />
            )}
        </div>
    );
}

function VisitPanel({
    company,
    id,
    visit,
}: {
    readonly company: ContentBlock | null;
    readonly id: string | undefined;
    readonly visit: null | Visit;
}) {
    return (
        <Panel
            className="grid grid-cols-[minmax(0,1fr)] gap-5 desktop:grid-cols-2 desktop:items-center desktop:gap-x-16 desktop:gap-y-10 narrow:grid-cols-[minmax(0,1fr)]"
            id={id}
        >
            {visit && (
                <>
                    <div>
                        <VisitWords visit={visit} />
                        <VisitHours
                            className="mt-4 desktop:mt-8"
                            hours={visit.hours}
                        />
                    </div>
                    {visit.hasMap && <ShopMap className="desktop:self-center" />}
                </>
            )}
            {company && <CompanyPart block={company} />}
        </Panel>
    );
}

function MessagePanel({
    block,
    id,
}: {
    readonly block: ContentBlock;
    readonly id: string | undefined;
}) {
    const { form, text, title } = FormValues.parse(block);

    return (
        form && (
            <Panel
                className="grid grid-cols-[minmax(0,1fr)] gap-6 desktop:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)] desktop:items-start desktop:gap-x-20 desktop:gap-y-10 narrow:grid-cols-[minmax(0,1fr)]"
                data-bar-rival=""
                id={id}
                tone={PanelTone.Terra}
            >
                <div>
                    <PanelTitle>{title}</PanelTitle>
                    <PanelText text={text} />
                </div>
                <Enter effect={EntranceEffect.Form}>
                    <FormCard form={form} title={title} />
                </Enter>
            </Panel>
        )
    );
}

export async function ContactView({ page, searchParams }: ViewProps) {
    const { blocks } = page;
    const hero = firstBlock(blocks, 'shop-hero');
    const company = firstBlock(blocks, 'company-details');
    const map = firstBlock(blocks, 'google-map');
    const form = firstBlock(blocks, 'form');
    const accordion = firstBlock(blocks, 'accordion');
    const anchors = anchorsOf(page);
    const [questions, visit, trail] = await Promise.all([
        readPageQuestions(accordion),
        readVisit(map),
        readPageBreadcrumb(page).then(trailOf),
    ]);
    const idOf = (block: ContentBlock | null) =>
        block === null ? undefined : anchors.get(block.id);

    return (
        <Panels>
            <ContactOpening
                opening={openingOf(hero, page)}
                optionsTitle={
                    company ? CompanyValues.parse(company).title : ''
                }
                trail={trail}
            />
            {(visit || company) && (
                <VisitPanel
                    company={company}
                    id={idOf(map)}
                    visit={visit}
                />
            )}
            {form && <MessagePanel block={form} id={idOf(form)} />}
            <Rest
                blocks={otherBlocks(blocks, [
                    hero,
                    company,
                    map,
                    form,
                    accordion,
                ])}
                page={page}
                searchParams={searchParams}
                tone={PanelTone.Sand}
            />
            {questions && (
                <QuestionsPanel
                    id={idOf(accordion)}
                    look={QuestionsLook.Contact}
                    part={questions}
                    tone={PanelTone.Light}
                />
            )}
        </Panels>
    );
}
