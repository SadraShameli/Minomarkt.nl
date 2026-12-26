import type { DayHours } from '@minomarkt/shared/shapes/pickup';
import { Weekday } from '@minomarkt/shared/values/order';

import {
    ContactDetails,
    ContactPart,
} from '~/components/page/contact-details';
import { OpeningHours } from '~/components/page/opening-hours';
import { OpeningStatus } from '~/components/page/opening-status';

function hoursOf(opens: string, closed: readonly Weekday[]): DayHours[] {
    return Object.values(Weekday).map((weekday) => ({
        closed: closed.includes(weekday),
        closes: '21:00',
        opens,
        weekday,
    }));
}

const PICKUP_HOURS = hoursOf('12:00', []);
const SHOP_HOURS = hoursOf('10:00', [Weekday.Sunday]);
const COMPANY = {
    address: {
        city: 'Voorbeeldstad',
        latitude: null,
        locality: '',
        longitude: null,
        postcode: '1234 AB',
        street: 'Voorbeeldstraat 1',
    },
    email: 'winkel@example.test',
    kvk: '12345678',
    phone: '0201234567',
    vat: 'NL000000000B00',
};

export function HoursExample() {
    const now = new Date().toISOString();

    return (
        <>
            <OpeningStatus days={PICKUP_HOURS} now={now} />
            <OpeningStatus days={SHOP_HOURS} label="Winkel" now={now} />
            <OpeningHours
                now={now}
                pickupHours={PICKUP_HOURS}
                shopHours={SHOP_HOURS}
            />
            <ContactDetails
                company={COMPANY}
                parts={[
                    ContactPart.Address,
                    ContactPart.Phone,
                    ContactPart.Email,
                    ContactPart.Registration,
                ]}
            />
        </>
    );
}
