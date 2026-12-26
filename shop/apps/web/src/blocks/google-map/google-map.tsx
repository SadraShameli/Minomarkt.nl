import type { SerializedEditorState } from '@payloadcms/richtext-lexical/lexical';

import { isProblem } from '@minomarkt/shared/shapes/answers';
import { RichText } from '@payloadcms/richtext-lexical/react';

import { ShopMap } from '~/components/map/shop-map';
import {
    ContactDetails,
    ContactPart,
} from '~/components/page/contact-details';
import { OpeningHours } from '~/components/page/opening-hours';
import { readSettings } from '~/server/shop';

type Shown = boolean | null;

export type GoogleMapBlock = {
    readonly showAddress?: Shown;
    readonly showContact?: Shown;
    readonly showContent?: Shown;
    readonly showEmail?: Shown;
    readonly showHours?: Shown;
    readonly showMap?: Shown;
    readonly showPhone?: Shown;
    readonly text?: SerializedEditorState | null;
    readonly title?: string | null;
};

export function contactPartsOf(block: GoogleMapBlock): ContactPart[] {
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

export async function GoogleMap({ block }: { readonly block: GoogleMapBlock }) {
    const settings = await readSettings();
    const known = isProblem(settings) ? null : settings;
    const parts = contactPartsOf(block);
    const hoursOf = (isPickup: boolean) =>
        (known?.hours.groups ?? [])
            .filter((group) => group.isPickup === isPickup)
            .flatMap(({ days }) =>
                days.map(({ day, ...hours }) => ({ ...hours, weekday: day })),
            );

    return (
        <div>
            {block.showContent !== false && (
                <>
                    {block.title && (
                        <h2 className="mb-space-16 text-[calc(clamp(30px,3.3vw,48px)*var(--title-scale))] leading-none font-extrabold tracking-[-0.03em]">
                            {block.title}
                        </h2>
                    )}
                    {block.text && (
                        <RichText
                            className="typeset-site typeset-answer mb-space-24 max-w-[38em]"
                            data={block.text}
                        />
                    )}
                </>
            )}
            <div className="grid gap-space-28">
                {known && parts.length > 0 && (
                    <ContactDetails company={known.company} parts={parts} />
                )}
                {known && block.showHours !== false && (
                    <OpeningHours
                        now={new Date().toISOString()}
                        pickupHours={hoursOf(true)}
                        shopHours={hoursOf(false)}
                    />
                )}
                {block.showMap !== false && (
                    <ShopMap className="h-105 desktop:h-105 narrow:h-105" />
                )}
            </div>
        </div>
    );
}
