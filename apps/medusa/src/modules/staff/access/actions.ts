import { Role } from '@minomarkt/shared/values/people';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';

const FOR_STAFF: ReadonlySet<StaffAction> = new Set<StaffAction>([
    StaffAction.AvailabilitySet,
    StaffAction.OrderCancel,
    StaffAction.OrderDelay,
    StaffAction.OrderNote,
    StaffAction.OrderStep,
    StaffAction.OrderStepMany,
    StaffAction.OrderCancelMany,
    StaffAction.OrderHandOverMany,
    StaffAction.PrintAgain,
    StaffAction.ReceiptDownload,
    StaffAction.FiguresDownload,
    StaffAction.PersonExport,
    StaffAction.PersonView,
    StaffAction.PersonErase,
    StaffAction.OrderMail,
    StaffAction.PrintJob,
]);

const WITHOUT_PERSONAL_DATA: ReadonlySet<StaffAction> = new Set<StaffAction>([
    StaffAction.AvailabilitySet,
    StaffAction.SystemRefresh,
    StaffAction.SystemRestart,
    StaffAction.JobRun,
    StaffAction.TelegramCommands,
    StaffAction.TelegramConnect,
    StaffAction.CouponMake,
    StaffAction.CouponStop,
    StaffAction.CouponRemove,
    StaffAction.OrderDelay,
    StaffAction.OrderStep,
    StaffAction.OrderStepMany,
    StaffAction.OrderHandOverMany,
    StaffAction.PickupReopen,
    StaffAction.PickupHours,
    StaffAction.OrderMove,
    StaffAction.PrintAgain,
    StaffAction.FiguresDownload,
    StaffAction.FiguresPeriod,
    StaffAction.TaxDownload,
    StaffAction.TaxRate,
    StaffAction.OrderingSwitch,
    StaffAction.OrderingPass,
    StaffAction.MessageRetry,
    StaffAction.DishStock,
    StaffAction.DishChoice,
    StaffAction.CatalogueEdit,
    StaffAction.PrintStation,
    StaffAction.PrintJob,
    StaffAction.SettingsChange,
    StaffAction.GoogleConnect,
]);

const WITHOUT_QUESTION: ReadonlySet<StaffAction> = new Set<StaffAction>([
    StaffAction.AvailabilitySet,
    StaffAction.TelegramCommands,
    StaffAction.TelegramConnect,
    StaffAction.OrderDelay,
    StaffAction.OrderNote,
    StaffAction.OrderStep,
    StaffAction.PrintAgain,
    StaffAction.ReceiptDownload,
    StaffAction.FiguresDownload,
    StaffAction.FiguresPeriod,
    StaffAction.TaxDownload,
    StaffAction.PersonExport,
    StaffAction.PersonView,
    StaffAction.OrderMail,
    StaffAction.MessageRetry,
    StaffAction.ReviewHandle,
    StaffAction.DishStock,
    StaffAction.DishChoice,
    StaffAction.GoogleConnect,
    StaffAction.LogView,
]);

export function roleFor(action: StaffAction): Role {
    return FOR_STAFF.has(action) ? Role.Staff : Role.Owner;
}

export function holdsPersonalData(action: StaffAction): boolean {
    return !WITHOUT_PERSONAL_DATA.has(action);
}

export function asksFirst(action: StaffAction): boolean {
    return !WITHOUT_QUESTION.has(action);
}
