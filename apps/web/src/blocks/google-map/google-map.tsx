import * as z from 'zod';

import { ShopMap } from '~/components/map/shop-map';
import { ContactDetails, ContactPart } from '~/components/page/contact-details';
import { OpeningHours } from '~/components/page/opening-hours';
import { presentMoment } from '~/lib/present-moment';
import { isStorePage, readPageLinks } from '~/server/content/page-links';
import { readSettings } from '~/server/shop';
import { TextValue, Words } from '~/views/parts/block-values';
import { answerOrNull } from '~/views/parts/shop-answer';
import { SiteText } from '~/views/parts/site-text';
import type { BlockProps } from '~/views/types';

const Shown = z.boolean().nullish();

export const MapValues = z.object({
    showAddress: Shown,
    showContact: Shown,
    showContent: Shown,
    showEmail: Shown,
    showHours: Shown,
    showMap: Shown,
    showPhone: Shown,
    text: TextValue,
    title: Words,
});
export type MapValues = z.output<typeof MapValues>;

export function contactPartsOf(block: MapValues): ContactPart[] {
    if (block.showContact === false) {
        return [];
    }
    const parts = [
        { isShown: block.showAddress, part: ContactPart.Address },
        { isShown: block.showPhone, part: ContactPart.Phone },
        { isShown: block.showEmail, part: ContactPart.Email },
    ];
    return parts
        .filter(({ isShown }) => isShown !== false)
        .map(({ part }) => part);
}

export async function GoogleMap({ block, page }: BlockProps) {
    const [settings, links] = await Promise.all([
        readSettings(),
        readPageLinks(),
    ]);
    const known = answerOrNull(settings);
    const values = MapValues.parse(block);
    const parts = contactPartsOf(values);
    const hoursOf = (isPickup: boolean) =>
        (known?.hours.groups ?? [])
            .filter((group) => group.isPickup === isPickup)
            .flatMap(({ days }) =>
                days.map(({ day, ...hours }) => ({ ...hours, weekday: day })),
            );

    return (
        <div>
            {values.showContent !== false && (
                <>
                    {values.title && (
                        <h2 className="mb-space-14-16 text-[calc(clamp(30px,3.3vw,48px)*var(--title-scale))] leading-none font-extrabold tracking-[-0.03em]">
                            {values.title}
                        </h2>
                    )}
                    <SiteText
                        className="typeset-answer mb-space-20-24 max-w-[38em]"
                        text={values.text}
                    />
                </>
            )}
            <div className="grid gap-space-23-28">
                {known && parts.length > 0 && (
                    <ContactDetails company={known.company} parts={parts} />
                )}
                {known && values.showHours !== false && (
                    <OpeningHours
                        now={new Date(presentMoment()).toISOString()}
                        pickupHours={hoursOf(true)}
                        shopHours={hoursOf(false)}
                    />
                )}
                {values.showMap !== false && (
                    <ShopMap
                        className="h-105 desktop:h-105 narrow:h-105"
                        isStore={isStorePage(page.id, links)}
                    />
                )}
            </div>
        </div>
    );
}
