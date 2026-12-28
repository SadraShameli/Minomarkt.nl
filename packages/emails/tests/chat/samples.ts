import type { ChatKind } from '@minomarkt/emails/define';
import { named, type Samples, usual } from '@minomarkt/emails/samples/sample';
import { alertSamples } from '@minomarkt/emails/samples/shop';
import type { ReportView } from '@minomarkt/shared/shapes/report';
import {
    MessageKind,
    ReportKind,
} from '@minomarkt/shared/values/message-kinds';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';

const line = {
    at: '2027-01-09T16:00:00.000Z',
    details: {},
    person: 'Sem Voorbeeld',
    subject: null,
    title: null,
};

const report: ReportView = {
    blocks: [
        {
            figures: [
                {
                    earlier: [
                        {
                            label: 'Vorige week',
                            value: { kind: 'count', value: 9 },
                        },
                    ],
                    label: 'Bestellingen',
                    value: { kind: 'count', value: 12 },
                },
                {
                    earlier: [],
                    label: 'Bestelwaarde',
                    value: { kind: 'cents', value: 18_250 },
                },
            ],
            kind: 'figures',
            title: 'Bestellingen',
        },
    ],
    contents: 'Zonder geannuleerde bestellingen.',
    dateName: 'Afhaaldag: 9 jan 2027',
    madeAt: '2027-01-09T16:00:00.000Z',
    title: 'Voorbeeldrapport',
};

export const chatSamples: Samples<ChatKind> = {
    ...alertSamples,
    [ReportKind.Morning]: usual(report),
    [ReportKind.Evening]: usual(report),
    [ReportKind.GoogleDay]: usual(report),
    [ReportKind.GoogleWeek]: usual(report),
    [ReportKind.GoogleMonth]: usual(report),
    [MessageKind.StaffLog]: [
        named('Gerecht uit tot morgen', {
            ...line,
            action: StaffAction.AvailabilitySet,
            details: { on: false, untilTomorrow: true },
            subject: 'prod_pizza',
            title: 'Pizza Voorbeeld',
        }),
        named('Kortingscode', {
            ...line,
            action: StaffAction.CouponMake,
            details: { code: 'VOORBEELD10', isNew: true },
        }),
        named('Bestelling verzet', {
            ...line,
            action: StaffAction.OrderMove,
            details: {
                newStart: '2027-01-10T17:00:00.000Z',
                oldStart: '2027-01-09T16:30:00.000Z',
            },
            subject: 'order_1042',
            title: '#1042',
        }),
        named('Dag gesloten', {
            ...line,
            action: StaffAction.PickupClose,
            details: { orders: 3 },
            subject: '2027-01-12',
        }),
        named('Dag weer open', {
            ...line,
            action: StaffAction.PickupReopen,
            subject: '2027-01-12',
        }),
        named('Punten', {
            ...line,
            action: StaffAction.PointsCorrect,
            details: { balance: 170, points: 50 },
            subject: 'cus_voorbeeld',
        }),
        named('Cache', {
            ...line,
            action: StaffAction.SystemRefresh,
            details: { emptied: 12, unanswered: 0 },
        }),
    ],
};
