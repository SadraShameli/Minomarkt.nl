import { conjunctionText } from '@minomarkt/shared/format';
import type { CoolingOffAnswer } from '@minomarkt/shared/shapes/cart';
import type { CompanyForSite } from '@minomarkt/shared/shapes/site-settings';
import { CoolingOff } from '@minomarkt/shared/values/order';

interface CoolingOffText {
    readonly hasPeriod: boolean;
    readonly text: string;
}

const FRESH = 'Voor vers eten geldt geen wettelijke bedenktijd.';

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
                text: `${FRESH} Voor ${conjunctionText(new Set(dishes))} heb je na het afhalen 14 dagen bedenktijd.`,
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

const NOT_DIALED = /[^\d+]/g;
const LINK = 'font-bold link-line-always';

export function CoolingOffNote({
    answer,
    contact: { email, phone },
}: {
    readonly answer: CoolingOffAnswer;
    readonly contact: Pick<CompanyForSite, 'email' | 'phone'>;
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
