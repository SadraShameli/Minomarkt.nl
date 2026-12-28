import {
    JobState,
    OrderState,
    PaperLayout,
    PayMethod,
    PayState,
    WayToPay,
} from '@minomarkt/shared/values/order';

import type {
    PrintBoard,
    PrintJobView,
} from '~/workflows/printing/read/board-shape';

export function inventJob(changes: Partial<PrintJobView> = {}): PrintJobView {
    return {
        id: 'job_1',
        requestId: 'initial:order_1',
        orderId: 'order_1',
        order: {
            number: '1234',
            customerName: 'Sam Voorbeeld',
            totalCents: 1090,
            openCents: 0,
            owedCents: 0,
            toCollectCents: 0,
            state: OrderState.Received,
            payState: PayState.Paid,
            way: WayToPay.Online,
            method: PayMethod.Ideal,
            placedAt: '2027-01-09T14:05:00.000Z',
            pickup: {
                startsAt: '2027-01-09T16:00:00.000Z',
                endsAt: '2027-01-09T16:15:00.000Z',
            },
        },
        stationId: 'station_1',
        paper: PaperLayout.Thermal,
        state: JobState.Held,
        attempt: 0,
        message: 'Printtaak aangemaakt',
        printerNumber: '',
        madeAt: '2027-01-09T14:06:00.000Z',
        changedAt: '2027-01-09T14:06:00.000Z',
        steps: [],
        ...changes,
    };
}

export function inventBoard(changes: Partial<PrintBoard> = {}): PrintBoard {
    return {
        now: '2027-01-09T14:30:00.000Z',
        hasVatNumber: true,
        settings: {
            automaticRelease: false,
            paper: PaperLayout.Thermal,
            stationId: 'station_1',
        },
        stations: [
            {
                id: 'station_1',
                name: 'Keuken',
                paper: PaperLayout.Thermal,
                lastSeenAt: '2027-01-09T14:29:50.000Z',
                on: true,
                message: '',
            },
        ],
        jobs: [inventJob()],
        waiting: 1,
        attention: 0,
        ...changes,
    };
}
