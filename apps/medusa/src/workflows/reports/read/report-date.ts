export const ReportDate = {
    PickupDay: 'pickup_day',
    OrderDay: 'order_day',
    BookedDay: 'booked_day',
} as const;

export type ReportDate = (typeof ReportDate)[keyof typeof ReportDate];
