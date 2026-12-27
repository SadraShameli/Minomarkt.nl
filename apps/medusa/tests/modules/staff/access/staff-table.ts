import { Role } from '@minomarkt/shared/values/people';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';

interface StaffRow {
    readonly asksFirst: boolean;
    readonly holdsPersonalData: boolean;
    readonly isInTelegram: boolean;
    readonly role: Role;
}

const row = (
    role: Role,
    holdsPersonalData: boolean,
    asksFirst: boolean,
    isInTelegram: boolean,
): StaffRow => ({ asksFirst, holdsPersonalData, isInTelegram, role });

export const STAFF_TABLE: Readonly<Record<StaffAction, StaffRow>> = {
    [StaffAction.AvailabilitySet]: row(Role.Staff, false, false, true),
    [StaffAction.SystemRefresh]: row(Role.Owner, false, true, true),
    [StaffAction.SystemRestart]: row(Role.Owner, false, true, false),
    [StaffAction.JobRun]: row(Role.Owner, false, true, false),
    [StaffAction.TelegramCommands]: row(Role.Owner, false, false, true),
    [StaffAction.TelegramConnect]: row(Role.Owner, false, false, true),
    [StaffAction.CouponMake]: row(Role.Owner, false, true, true),
    [StaffAction.CouponStop]: row(Role.Owner, false, true, true),
    [StaffAction.CouponRemove]: row(Role.Owner, false, true, false),
    [StaffAction.RequestHandle]: row(Role.Owner, true, true, true),
    [StaffAction.PointsCorrect]: row(Role.Owner, true, true, true),
    [StaffAction.OrderCancel]: row(Role.Staff, true, true, true),
    [StaffAction.OrderDelay]: row(Role.Staff, false, false, true),
    [StaffAction.OrderNote]: row(Role.Staff, true, false, true),
    [StaffAction.OrderStep]: row(Role.Staff, false, false, true),
    [StaffAction.OrderStepMany]: row(Role.Staff, false, true, false),
    [StaffAction.OrderCorrectStep]: row(Role.Owner, true, true, false),
    [StaffAction.OrderCancelMany]: row(Role.Staff, true, true, false),
    [StaffAction.OrderHandOverMany]: row(Role.Staff, false, true, true),
    [StaffAction.PickupClose]: row(Role.Owner, true, true, true),
    [StaffAction.PickupReopen]: row(Role.Owner, false, true, true),
    [StaffAction.PickupHours]: row(Role.Owner, false, true, false),
    [StaffAction.OrderMove]: row(Role.Owner, false, true, true),
    [StaffAction.PrintAgain]: row(Role.Staff, false, false, true),
    [StaffAction.ReceiptDownload]: row(Role.Staff, true, false, true),
    [StaffAction.FiguresDownload]: row(Role.Staff, false, false, true),
    [StaffAction.FiguresPeriod]: row(Role.Owner, false, false, true),
    [StaffAction.OrderRefund]: row(Role.Owner, true, true, false),
    [StaffAction.OrderEnter]: row(Role.Owner, true, true, false),
    [StaffAction.OrderChange]: row(Role.Owner, true, true, false),
    [StaffAction.TaxDownload]: row(Role.Owner, false, false, false),
    [StaffAction.TaxRate]: row(Role.Owner, false, true, false),
    [StaffAction.PersonExport]: row(Role.Staff, true, false, false),
    [StaffAction.PersonView]: row(Role.Staff, true, false, true),
    [StaffAction.PersonErase]: row(Role.Staff, true, true, false),
    [StaffAction.OrderingSwitch]: row(Role.Owner, false, true, false),
    [StaffAction.OrderingPass]: row(Role.Owner, false, true, false),
    [StaffAction.OrderMail]: row(Role.Staff, true, false, false),
    [StaffAction.MessageRetry]: row(Role.Owner, false, false, false),
    [StaffAction.ReviewHandle]: row(Role.Owner, true, false, false),
    [StaffAction.CustomerCorrect]: row(Role.Owner, true, true, false),
    [StaffAction.CustomerClaim]: row(Role.Owner, true, true, false),
    [StaffAction.DishStock]: row(Role.Owner, false, false, false),
    [StaffAction.DishChoice]: row(Role.Owner, false, false, false),
    [StaffAction.CatalogueEdit]: row(Role.Owner, false, true, false),
    [StaffAction.PrintStation]: row(Role.Owner, false, true, false),
    [StaffAction.PrintJob]: row(Role.Staff, false, true, false),
    [StaffAction.StaffChange]: row(Role.Owner, true, true, false),
    [StaffAction.SettingsChange]: row(Role.Owner, false, true, false),
    [StaffAction.GoogleConnect]: row(Role.Owner, false, false, false),
    [StaffAction.LogView]: row(Role.Owner, true, false, true),
};
