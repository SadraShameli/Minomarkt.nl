import type { ShopStatus } from '@minomarkt/shared/shapes/pickup';
import type { CompanyForSite } from '@minomarkt/shared/shapes/site-settings';
import * as z from 'zod';

import { contactPartsOf } from '~/blocks/google-map/google-map';
import { EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import {
    ContactDetails,
    type ContactPart,
} from '~/components/page/contact-details';
import { OpeningHours } from '~/components/page/opening-hours';
import { OpeningStatus } from '~/components/page/opening-status';
import type { ContentBlock, TextView } from '~/server/content';
import { readSettings, readStatus } from '~/server/shop';

import { TextValue, Words } from './block-values';
import { PanelText, PanelTitle } from './panel-words';
import { answerOrNull } from './shop-answer';

const Shown = z.boolean().nullish();

const MapValues = z.object({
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

export interface Visit {
    readonly company: CompanyForSite | null;
    readonly details: readonly ContactPart[];
    readonly hasMap: boolean;
    readonly hours: ShopStatus | null;
    readonly text: TextView | null;
    readonly title: string;
}

export async function readVisit(
    block: ContentBlock | null,
): Promise<Visit | null> {
    if (block === null) {
        return null;
    }
    const values = MapValues.parse(block);
    const showsWords = values.showContent !== false;
    const [settings, status] = await Promise.all([
        readSettings(),
        readStatus(),
    ]);
    return {
        company: answerOrNull(settings)?.company ?? null,
        details: contactPartsOf(values),
        hasMap: values.showMap !== false,
        hours: values.showHours === false ? null : answerOrNull(status),
        text: showsWords ? values.text : null,
        title: showsWords ? values.title : '',
    };
}

export function VisitWords({
    visit: { text, title },
}: {
    readonly visit: Visit;
}) {
    return (
        <>
            <PanelTitle>{title}</PanelTitle>
            <PanelText text={text} />
        </>
    );
}

export function VisitDetails({
    className,
    visit: { company, details },
}: {
    readonly className?: string;
    readonly visit: Visit;
}) {
    return (
        company !== null &&
        details.length > 0 && (
            <Enter
                effect={EntranceEffect.Rise}
                render={
                    <ContactDetails
                        className={className}
                        company={company}
                        parts={details}
                    />
                }
            />
        )
    );
}

export function StoreStatus({
    className,
    status: { now, shopHours },
}: {
    readonly className?: string;
    readonly status: ShopStatus;
}) {
    return (
        <OpeningStatus
            className={className}
            days={shopHours}
            label="Winkel"
            now={now}
        />
    );
}

export function VisitHours({
    className,
    hours,
    isWhite = false,
}: {
    readonly className?: string;
    readonly hours: ShopStatus | null;
    readonly isWhite?: boolean;
}) {
    return (
        hours !== null && (
            <Enter className={className} effect={EntranceEffect.Table}>
                <OpeningHours
                    now={hours.now}
                    pickupHours={hours.pickupHours}
                    shopHours={hours.shopHours}
                    variant={isWhite ? 'white' : 'default'}
                />
            </Enter>
        )
    );
}
