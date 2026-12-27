import { FormKind } from '@minomarkt/shared/values/requests';
import { getTranslations } from 'next-intl/server';
import * as z from 'zod';

import { FormCard } from '~/blocks/form/form';
import { routeAddress, ShopMap } from '~/components/map/shop-map';
import { beatsOf, EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import { ArrowLink } from '~/components/page/arrow-link';
import { ContactDetails, ContactPart } from '~/components/page/contact-details';
import { OpeningStatus } from '~/components/page/opening-status';
import { type PageAction, PageActions } from '~/components/page/page-actions';
import { OpeningLayout, PageOpening } from '~/components/page/page-opening';
import { Panel, Panels, PanelTone } from '~/components/page/panels';
import type { TrailLink } from '~/components/page/trail';
import { PageAnchor } from '~/content/utilities/page-anchors';
import { PageBlock } from '~/content/utilities/screen-blocks';
import { unbroken } from '~/lib/unbroken';
import type { ContentValues } from '~/server/content-view';
import { readSettings, readStatus } from '~/server/shop';
import { actionOf, actionsOf } from '~/views/parts/actions';
import { LinkValue, Words } from '~/views/parts/block-values';
import { FormWithPhone } from '~/views/parts/form-with-phone';
import { neededBlock, otherBlocks, shownPart } from '~/views/parts/page-blocks';
import { PanelText } from '~/views/parts/panel-text';
import { PanelTitle } from '~/views/parts/panel-title';
import {
    QuestionsLook,
    QuestionsPanel,
    readPageQuestions,
} from '~/views/parts/questions';
import { readPageBreadcrumb, trailOf } from '~/views/parts/read-trail';
import { Rest } from '~/views/parts/rest';
import { answerOrNull } from '~/views/parts/shop-answer';
import {
    readVisit,
    StoreStatus,
    type Visit,
    VisitHours,
    VisitWords,
} from '~/views/parts/visit';
import type { ViewProps } from '~/views/types';

import { contactOptions } from './contact-options';
import { OptionList } from './option-list';

const Values = z.object({
    button: LinkValue,
    optionsTitle: Words,
    phoneText: Words,
    text: Words,
    title: Words,
});
const DetailsValues = z.object({ button: LinkValue });
const FormValues = z.object({ text: Words, title: Words });

const COMPANY_PARTS = [
    ContactPart.Address,
    ContactPart.Phone,
    ContactPart.Email,
    ContactPart.Registration,
] as const;

const OPENING = [
    'min-h-0 desktop:min-h-0 desktop:pb-9 desktop:[@media(min-height:1101px)]:min-h-0 low:pb-6 lowest:pb-3',
    'desktop:[&>[data-slot=opening-content]]:grid desktop:[&>[data-slot=opening-content]]:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] desktop:[&>[data-slot=opening-content]]:items-start desktop:[&>[data-slot=opening-content]]:gap-x-16 desktop:[&>[data-slot=opening-content]>nav]:col-span-full narrow:[&>[data-slot=opening-content]]:gap-x-8 tablet:[&>[data-slot=opening-content]]:grid-cols-2',
    '[&_[data-slot=opening-introduction]]:mt-space-11-12 smallest:[&_[data-slot=opening-introduction]]:mt-2 desktop:[&_[data-slot=opening-introduction]]:mt-2.5',
    'max-[349px]:[@media(max-height:600px)]:[&_[data-slot=opening-text]]:hidden',
].join(' ');

const STATUS =
    'narrow:[&>span+span]:basis-full max-[349px]:[&>span+span]:basis-full';
const FIRST_STATUS =
    '[[data-slot=opening-text]+div>&]:mt-3 smallest:[[data-slot=opening-text]+div>&]:mt-2 desktop:[[data-slot=opening-text]+div>&]:mt-5';
const LINKS =
    'mt-3.5 short:mt-[11px] desktop:col-span-full desktop:mt-5 lowest:mt-0.5 [&_a[href*="#"]>svg]:rotate-90 rtl:[&_a[href*="#"]>svg]:-rotate-90';

async function ContactOpening({
    opening: { button, optionsTitle, phoneText, text, title },
    trail,
}: {
    readonly opening: z.output<typeof Values>;
    readonly trail: readonly TrailLink[];
}) {
    const [settings, status, common, t] = await Promise.all([
        readSettings().then(answerOrNull),
        readStatus().then(answerOrNull),
        getTranslations('common'),
        getTranslations('pages'),
    ]);
    const options = settings
        ? contactOptions(
              settings.company,
              routeAddress(settings.keys),
              phoneText,
              { common, t },
          )
        : [];
    const links = actionsOf([button]);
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

async function CompanyPart({ part }: { readonly part: ContentValues }) {
    const settings = answerOrNull(await readSettings());
    const about = actionOf(DetailsValues.parse(part).button);
    if (!settings && !about) {
        return null;
    }

    return (
        <div className="grid gap-3 border-t-2 border-primary-200 pt-4 desktop:col-span-full desktop:flex desktop:flex-wrap desktop:items-start desktop:justify-between desktop:gap-x-12 desktop:gap-y-5 desktop:pt-8">
            {settings && (
                <Enter effect={EntranceEffect.Rise}>
                    <ContactDetails
                        className="grid-cols-[max-content_minmax(0,1fr)] gap-x-[clamp(8px,calc(100vw-312px),var(--spacing-space-39-48))] desktop:flex desktop:flex-wrap desktop:gap-x-[clamp(36px,5vw,80px)] desktop:gap-y-5 desktop:*:w-auto"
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
    details,
    visit,
}: {
    readonly details: ContentValues | null;
    readonly visit: null | Visit;
}) {
    return (
        <Panel
            className="grid grid-cols-[minmax(0,1fr)] gap-5 desktop:grid-cols-2 desktop:items-center desktop:gap-x-16 desktop:gap-y-10 narrow:grid-cols-[minmax(0,1fr)]"
            id={visit ? PageAnchor.Visit : undefined}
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
                    {visit.hasMap && (
                        <ShopMap className="desktop:self-center" />
                    )}
                </>
            )}
            {details && <CompanyPart part={details} />}
        </Panel>
    );
}

function MessagePanel({
    part,
    phone,
}: {
    readonly part: ContentValues;
    readonly phone: string;
}) {
    const { text, title } = FormValues.parse(part);

    return (
        <Panel
            className="grid grid-cols-[minmax(0,1fr)] gap-6 desktop:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)] desktop:items-start desktop:gap-x-20 desktop:gap-y-10 narrow:grid-cols-[minmax(0,1fr)]"
            data-bar-rival=""
            id={PageAnchor.ContactForm}
            tone={PanelTone.Terra}
        >
            <div>
                <PanelTitle>{title}</PanelTitle>
                <PanelText text={text} />
            </div>
            <FormWithPhone phone={phone}>
                <FormCard form={FormKind.Contact} title={title} />
            </FormWithPhone>
        </Panel>
    );
}

export async function ContactView({ page, searchParams }: ViewProps) {
    const block = neededBlock(page.blocks, PageBlock.Contact);
    const opening = Values.parse(block);
    const details = shownPart(block.details);
    const form = shownPart(block.form);
    const [questions, visit, trail, settings] = await Promise.all([
        readPageQuestions(shownPart(block.questions)),
        readVisit(shownPart(block.visit)),
        readPageBreadcrumb(page).then(trailOf),
        readSettings().then(answerOrNull),
    ]);

    return (
        <Panels>
            <ContactOpening
                opening={{ ...opening, title: opening.title || page.title }}
                trail={trail}
            />
            {(visit ?? details) && (
                <VisitPanel details={details} visit={visit} />
            )}
            {form && (
                <MessagePanel
                    part={form}
                    phone={settings?.company.phone ?? ''}
                />
            )}
            <Rest
                blocks={otherBlocks(page.blocks, [block])}
                page={page}
                searchParams={searchParams}
                tone={PanelTone.Sand}
            />
            {questions && (
                <QuestionsPanel
                    look={QuestionsLook.Contact}
                    part={questions}
                    tone={PanelTone.Light}
                />
            )}
        </Panels>
    );
}
