export const ReportDate = {
    PickupDay: 'pickup_day',
    OrderDay: 'order_day',
    BookedDay: 'booked_day',
} as const;

export type ReportDate = (typeof ReportDate)[keyof typeof ReportDate];

export const StandardReport = {
    Sales: 'sales',
    Orders: 'orders',
    Dishes: 'dishes',
    Categories: 'categories',
    Coupons: 'coupons',
    Customers: 'customers',
    Stock: 'stock',
    Vat: 'vat',
} as const;

export type StandardReport =
    (typeof StandardReport)[keyof typeof StandardReport];

export const Comparison = {
    Before: 'before',
    LastYear: 'last_year',
} as const;

export type Comparison = (typeof Comparison)[keyof typeof Comparison];

export const StandardPeriod = {
    Today: 'today',
    Yesterday: 'yesterday',
    ThisWeek: 'this_week',
    LastWeek: 'last_week',
    ThisMonth: 'this_month',
    LastMonth: 'last_month',
    ThisQuarter: 'this_quarter',
    LastQuarter: 'last_quarter',
    ThisYear: 'this_year',
    LastYear: 'last_year',
} as const;

export type StandardPeriod =
    (typeof StandardPeriod)[keyof typeof StandardPeriod];

export const StockFilter = {
    All: 'all',
    Low: 'low',
    SoldOut: 'sold_out',
} as const;

export type StockFilter = (typeof StockFilter)[keyof typeof StockFilter];
