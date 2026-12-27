import type { CoolingOffAnswer } from '@minomarkt/shared/shapes/cart';
import type { ChosenTime } from '@minomarkt/shared/shapes/pickup';
import { CoolingOff } from '@minomarkt/shared/values/order';

import { pickupText } from '~/lib/dutch';

import type { Seller } from './seller-details';
import { type ChosenWay, wayInSentence } from './ways-to-pay';

interface CoolingOffText {
    readonly hasPeriod: boolean;
    readonly text: string;
}

const FRESH = 'Voor vers eten geldt geen wettelijke bedenktijd.';

const names = new Intl.ListFormat('nl', { type: 'conjunction' });

export function coolingOffText({
    answer,
    dishes,
}: CoolingOffAnswer): CoolingOffText {
    switch (answer) {
        case CoolingOff.None: {
            return { hasPeriod: false, text: FRESH };
        }
        case CoolingOff.Part: {
            return {
                hasPeriod: true,
                text: `${FRESH} Voor ${names.format(new Set(dishes))} heb je na het afhalen 14 dagen bedenktijd.`,
            };
        }
        case CoolingOff.All: {
            return {
                hasPeriod: true,
                text: 'Je hebt na het afhalen 14 dagen bedenktijd.',
            };
        }
    }
}

type SellerContact = Pick<Seller, 'email' | 'phone'>;

const NOT_DIALED = /[^\d+]/g;
const LINK = 'font-bold link-line-always';

export function CoolingOffNote({
    answer,
    contact: { email, phone },
}: {
    readonly answer: CoolingOffAnswer;
    readonly contact: SellerContact;
}) {
    const { hasPeriod, text } = coolingOffText(answer);
    return (
        <p>
            {text}
            {hasPeriod && (
                <>
                    {' '}
                    Wil je die gebruiken?{' '}
                    <a
                        className={LINK}
                        href={`tel:${phone.replaceAll(NOT_DIALED, '')}`}
                    >
                        Bel
                    </a>{' '}
                    of{' '}
                    <a className={LINK} href={`mailto:${email}`}>
                        mail
                    </a>{' '}
                    ons.
                </>
            )}
        </p>
    );
}

export function OrderConditions({
    chosen,
    contact,
    coolingOff,
    pickup,
    totalCents,
}: {
    readonly chosen: ChosenWay | null;
    readonly contact: SellerContact;
    readonly coolingOff: CoolingOffAnswer;
    readonly pickup: ChosenTime | null;
    readonly totalCents: number;
}) {
    return (
        <div className="mt-space-16-20 grid gap-1.5 text-16-17 leading-[1.4]">
            {pickup !== null && <p>Afhalen op {pickupText(pickup)}.</p>}
            {totalCents > 0 && chosen !== null && (
                <p>Je betaalt {wayInSentence(chosen)}.</p>
            )}
            <CoolingOffNote answer={coolingOff} contact={contact} />
        </div>
    );
}
