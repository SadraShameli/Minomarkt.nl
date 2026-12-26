export const StaffAction = {
    AvailabilitySet: 'availability.set',
    SystemRefresh: 'system.refresh',
    SystemRestart: 'system.restart',
    JobRun: 'job.run',
    TelegramCommands: 'telegram.commands',
    TelegramConnect: 'telegram.connect',
    CouponMake: 'coupon.make',
    CouponStop: 'coupon.stop',
    CouponRemove: 'coupon.remove',
    RequestHandle: 'request.handle',
    PointsCorrect: 'points.correct',
    OrderCancel: 'order.cancel',
    OrderDelay: 'order.delay',
    OrderNote: 'order.note',
    OrderStep: 'order.step',
    OrderStepMany: 'order.step_many',
    OrderCorrectStep: 'order.correct_step',
    OrderCancelMany: 'order.cancel_many',
    OrderHandOverMany: 'order.hand_over_many',
    PickupClose: 'pickup.close',
    PickupReopen: 'pickup.reopen',
    PickupHours: 'pickup.hours',
    OrderMove: 'order.move',
    PrintAgain: 'print.again',
    ReceiptDownload: 'receipt.download',
    FiguresDownload: 'figures.download',
    FiguresPeriod: 'figures.period',
    OrderRefund: 'order.refund',
    OrderEnter: 'order.enter',
    OrderChange: 'order.change',
    TaxDownload: 'tax.download',
    TaxRate: 'tax.rate',
    PersonExport: 'person.export',
    PersonView: 'person.view',
    PersonErase: 'person.erase',
    OrderingSwitch: 'ordering.switch',
    OrderingPass: 'ordering.pass',
    SpeedMeasure: 'speed.measure',
    OrderMail: 'order.mail',
    MessageRetry: 'message.retry',
    ReviewHandle: 'review.handle',
    CustomerCorrect: 'customer.correct',
    CustomerClaim: 'customer.claim',
    DishStock: 'dish.stock',
    DishChoice: 'dish.choice',
    CatalogueEdit: 'catalogue.edit',
    PrintStation: 'print.station',
    PrintJob: 'print.job',
    StaffChange: 'staff.change',
    SettingsChange: 'settings.change',
    GoogleConnect: 'google.connect',
    LogView: 'log.view',
} as const;

export type StaffAction = (typeof StaffAction)[keyof typeof StaffAction];

export const ActionResult = {
    Done: 'done',
    Refused: 'refused',
    Cancelled: 'cancelled',
    Expired: 'expired',
    Failed: 'failed',
} as const;

export type ActionResult = (typeof ActionResult)[keyof typeof ActionResult];

export const SettingGroup = {
    Company: 'company',
    Hours: 'hours',
    Restaurant: 'restaurant',
    Ordering: 'ordering',
    Pickup: 'pickup',
    Points: 'points',
    Welcome: 'welcome',
    Reviews: 'reviews',
    Newsletter: 'newsletter',
    Messages: 'messages',
    Telegram: 'telegram',
    Printing: 'printing',
    Google: 'google',
    Search: 'search',
    Errors: 'errors',
    Keys: 'keys',
    Running: 'running',
} as const;

export type SettingGroup = (typeof SettingGroup)[keyof typeof SettingGroup];

export const OutsideCopyService = {
    Algolia: 'algolia',
    AlgoliaOrders: 'algolia_orders',
    GoogleAnalytics: 'google_analytics',
    Merchant: 'merchant',
    BusinessProfile: 'business_profile',
    Brevo: 'brevo',
} as const;

export type OutsideCopyService =
    (typeof OutsideCopyService)[keyof typeof OutsideCopyService];

export const ReportFileState = {
    Working: 'working',
    Ready: 'ready',
    Failed: 'failed',
} as const;

export type ReportFileState =
    (typeof ReportFileState)[keyof typeof ReportFileState];

export const ReportFileType = {
    Pdf: 'pdf',
    Png: 'png',
    Csv: 'csv',
} as const;

export type ReportFileType =
    (typeof ReportFileType)[keyof typeof ReportFileType];
