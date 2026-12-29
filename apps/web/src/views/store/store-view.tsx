import * as z from 'zod';

import { NamedDrawing } from '~/components/drawings/named-drawing';
import { DrawingName } from '~/components/drawings/names';
import { readFrame } from '~/components/frame/frame-data';
import { isFilledLogo } from '~/components/frame/partner-logo';
import { ShopMap } from '~/components/map/shop-map';
import { ArrowLink } from '~/components/page/arrow-link';
import { OpeningLayout, PageOpening } from '~/components/page/page-opening';
import { Panel, Panels, PanelTone } from '~/components/page/panels';
import { Photo } from '~/components/photo/photo';
import { cn } from '~/lib/utils';
import type { ContentBlock } from '~/server/content-view';
import type { LogoView } from '~/server/content/quotes-and-logos';
import { anchorsOf } from '~/views/anchors';
import { actionOf } from '~/views/parts/actions';
import { PhotoValue, Words } from '~/views/parts/block-values';
import { PartValues } from '~/views/parts/drawing-list';
import { openingOf } from '~/views/parts/opening-of';
import { OpeningPhoto } from '~/views/parts/opening-photo';
import { firstBlock, otherBlocks } from '~/views/parts/page-blocks';
import { PanelTitle } from '~/views/parts/panel-title';
import { galleryOf, PhotoStrip, StripKind } from '~/views/parts/photo-strip';
import { readPageBreadcrumb, trailOf } from '~/views/parts/read-trail';
import { Rest } from '~/views/parts/rest';
import { SiteText } from '~/views/parts/site-text';
import {
    readVisit,
    StoreStatus,
    type Visit,
    VisitDetails,
    VisitHours,
    VisitWords,
} from '~/views/parts/visit';
import type { ViewProps } from '~/views/types';

import { type Department, Departments } from './departments';

const StorePart = PartValues.element.extend({ photo: PhotoValue });
type StorePart = z.output<typeof StorePart>;

const DepartmentValues = z.object({
    parts: z.array(StorePart),
    title: Words,
});

const PHOTO_SIZES =
    '(max-width: 50em) max(100vw - 40px, 58vw), max(50vw, clamp(380px, 100svh - 353px, 640px))';

function Partners({ partners }: { readonly partners: readonly LogoView[] }) {
    return (
        partners.length > 0 && (
            <div className="flex flex-col items-center gap-2 min-[1181px]:flex-row">
                {partners.map(({ id, name, picture }) => {
                    const isFilled = isFilledLogo(name);
                    return (
                        picture && (
                            <span
                                className={cn(
                                    'flex h-(--partner-height) items-center overflow-clip rounded-corner-12-14 bg-white [--partner-height:44px] min-[560px]:[--partner-height:var(--spacing-size-48-56)] low:[--partner-height:40px]',
                                    !isFilled && 'px-space-11-12',
                                )}
                                key={id}
                            >
                                <Photo
                                    className={cn(
                                        'block w-auto max-w-none',
                                        isFilled
                                            ? 'h-(--partner-height)'
                                            : 'h-[calc(var(--partner-height)/2)]',
                                    )}
                                    photo={{
                                        ...picture,
                                        alternativeText: name,
                                    }}
                                    sizes="160px"
                                />
                            </span>
                        )
                    );
                })}
            </div>
        )
    );
}

function Picture({
    part: { drawing, photo },
    partners,
}: {
    readonly part: StorePart;
    readonly partners: readonly LogoView[];
}) {
    if (photo) {
        return (
            <div className="relative h-[58vw] desktop:absolute desktop:inset-0 desktop:h-auto">
                <Photo boxShape={1} photo={photo} sizes={PHOTO_SIZES} />
            </div>
        );
    }

    return (
        drawing && (
            <div className="flex h-[46vw] items-center justify-evenly gap-3.5 bg-primary-700 p-4 min-[560px]:max-desktop:h-[36vw] desktop:absolute desktop:inset-[44px_24px_150px] desktop:h-auto desktop:flex-col desktop:justify-center desktop:gap-8 desktop:p-0 low:inset-[24px_24px_120px] low:gap-3.5 narrow:inset-[76px_14px_150px] narrow:gap-4.5">
                <NamedDrawing
                    className="h-size-104-120 min-[560px]:h-size-172-200 low:h-[110px] narrow:h-[120px] [&_svg]:h-full [&_svg]:w-auto"
                    name={drawing}
                />
                {drawing === DrawingName.Parcel && (
                    <Partners partners={partners} />
                )}
            </div>
        )
    );
}

async function DepartmentsPanel({ block }: { readonly block: ContentBlock }) {
    const { parts, title } = DepartmentValues.parse(block);
    if (parts.length === 0) {
        return null;
    }
    const { footer } = await readFrame();
    const departments = parts.map((part): Department => {
        const link = actionOf(part.button);
        return {
            details: (
                <>
                    <SiteText
                        className="typeset-answer pt-2 text-balance desktop:pt-3"
                        text={part.text}
                    />
                    {link && <ArrowLink link={link} />}
                </>
            ),
            id: part.id,
            name: part.title,
            picture: <Picture part={part} partners={footer.partners} />,
        };
    });

    return (
        <Panel>
            <PanelTitle className="low:text-[52px]">{title}</PanelTitle>
            <Departments departments={departments} />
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
    const hasDetails = visit.company !== null && visit.details.length > 0;

    return (
        <Panel
            className="grid grid-cols-[minmax(0,1fr)] gap-7 desktop:grid-cols-2 desktop:items-start desktop:gap-x-16 desktop:gap-y-12 narrow:grid-cols-[minmax(0,1fr)]"
            id={id}
            tone={PanelTone.Light}
        >
            <div>
                <VisitWords visit={visit} />
            </div>
            {hasDetails && (
                <div className="-mt-3 desktop:col-span-full desktop:mt-0 narrow:-mt-4">
                    <VisitDetails
                        className="desktop:grid-cols-[repeat(3,max-content)]"
                        visit={visit}
                    />
                </div>
            )}
            {visit.hours && (
                <div className="min-[1181px]:[grid-area:1/2]">
                    <StoreStatus
                        className="mb-3.5 desktop:mb-4.5"
                        status={visit.hours}
                    />
                    <VisitHours hours={visit.hours} isWhite />
                </div>
            )}
            {visit.hasMap && (
                <div className="col-span-full">
                    <ShopMap isStore />
                </div>
            )}
        </Panel>
    );
}

export async function StoreView({ page, searchParams }: ViewProps) {
    const { blocks } = page;
    const hero = firstBlock(blocks, 'shop-hero');
    const departments = firstBlock(blocks, 'split-icon');
    const photos = firstBlock(blocks, 'photo-gallery');
    const map = firstBlock(blocks, 'google-map');
    const opening = openingOf(hero, page);
    const gallery = galleryOf(photos);
    const [visit, trail] = await Promise.all([
        readVisit(map),
        readPageBreadcrumb(page).then(trailOf),
    ]);

    return (
        <Panels>
            <PageOpening
                actions={opening.actions}
                introduction={
                    visit?.hours
                        ? [
                              <StoreStatus
                                  className="mt-3 max-[340px]:min-h-[2.5em] desktop:mt-5 smallest:mt-2"
                                  key="status"
                                  status={visit.hours}
                              />,
                          ]
                        : []
                }
                layout={OpeningLayout.Framed}
                photo={
                    opening.photo && (
                        <OpeningPhoto
                            photo={opening.photo}
                            title={opening.title}
                        />
                    )
                }
                photoCover={
                    <span className="pointer-events-none absolute inset-x-0 -top-0.5 bottom-0 -translate-y-[102%] border-b-[22px] border-primary-950 shutter-slats [@media(scripting:enabled)]:motion-safe:animate-shutter" />
                }
                text={opening.text}
                title={opening.title}
                trail={trail}
            />
            {departments && <DepartmentsPanel block={departments} />}
            {gallery && (
                <Panel tone={PanelTone.Dark}>
                    <PhotoStrip gallery={gallery} kind={StripKind.Store} />
                </Panel>
            )}
            <Rest
                blocks={otherBlocks(blocks, [hero, departments, photos, map])}
                page={page}
                searchParams={searchParams}
                tone={PanelTone.Warm}
            />
            {visit && (
                <VisitPanel
                    id={map ? anchorsOf(page).get(map.id) : undefined}
                    visit={visit}
                />
            )}
        </Panels>
    );
}
