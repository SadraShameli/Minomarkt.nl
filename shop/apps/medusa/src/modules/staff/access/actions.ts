import { Role } from '@minomarkt/shared/values/people';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';

export const Confirm = {
    Never: 'never',
    Sometimes: 'sometimes',
    Always: 'always',
} as const;

export type Confirm = (typeof Confirm)[keyof typeof Confirm];

export const InTelegram = {
    None: 'none',
    Part: 'part',
    All: 'all',
} as const;

export type InTelegram = (typeof InTelegram)[keyof typeof InTelegram];

export interface StaffActionRule {
    readonly confirm: Confirm;
    readonly personalData: boolean;
    readonly role: Role;
    readonly telegram: InTelegram;
}

export const STAFF_ACTIONS: Readonly<Record<StaffAction, StaffActionRule>> = {
    [StaffAction.AvailabilitySet]: {
        confirm: Confirm.Never,
        personalData: false,
        role: Role.Staff,
        telegram: InTelegram.All,
    },
    [StaffAction.SystemRefresh]: {
        confirm: Confirm.Always,
        personalData: false,
        role: Role.Owner,
        telegram: InTelegram.All,
    },
    [StaffAction.SystemRestart]: {
        confirm: Confirm.Always,
        personalData: false,
        role: Role.Owner,
        telegram: InTelegram.None,
    },
    [StaffAction.JobRun]: {
        confirm: Confirm.Always,
        personalData: false,
        role: Role.Owner,
        telegram: InTelegram.None,
    },
    [StaffAction.TelegramCommands]: {
        confirm: Confirm.Never,
        personalData: false,
        role: Role.Owner,
        telegram: InTelegram.All,
    },
    [StaffAction.TelegramConnect]: {
        confirm: Confirm.Never,
        personalData: false,
        role: Role.Owner,
        telegram: InTelegram.All,
    },
    [StaffAction.CouponMake]: {
        confirm: Confirm.Always,
        personalData: false,
        role: Role.Owner,
        telegram: InTelegram.Part,
    },
    [StaffAction.CouponStop]: {
        confirm: Confirm.Always,
        personalData: false,
        role: Role.Owner,
        telegram: InTelegram.All,
    },
    [StaffAction.CouponRemove]: {
        confirm: Confirm.Always,
        personalData: false,
        role: Role.Owner,
        telegram: InTelegram.None,
    },
    [StaffAction.RequestHandle]: {
        confirm: Confirm.Always,
        personalData: true,
        role: Role.Owner,
        telegram: InTelegram.All,
    },
    [StaffAction.PointsCorrect]: {
        confirm: Confirm.Always,
        personalData: true,
        role: Role.Owner,
        telegram: InTelegram.All,
    },
    [StaffAction.OrderCancel]: {
        confirm: Confirm.Always,
        personalData: true,
        role: Role.Staff,
        telegram: InTelegram.All,
    },
    [StaffAction.OrderDelay]: {
        confirm: Confirm.Never,
        personalData: false,
        role: Role.Staff,
        telegram: InTelegram.All,
    },
    [StaffAction.OrderNote]: {
        confirm: Confirm.Never,
        personalData: true,
        role: Role.Staff,
        telegram: InTelegram.All,
    },
    [StaffAction.OrderStep]: {
        confirm: Confirm.Never,
        personalData: false,
        role: Role.Staff,
        telegram: InTelegram.All,
    },
    [StaffAction.OrderStepMany]: {
        confirm: Confirm.Always,
        personalData: false,
        role: Role.Staff,
        telegram: InTelegram.None,
    },
    [StaffAction.OrderCorrectStep]: {
        confirm: Confirm.Always,
        personalData: false,
        role: Role.Owner,
        telegram: InTelegram.None,
    },
    [StaffAction.OrderCancelMany]: {
        confirm: Confirm.Always,
        personalData: true,
        role: Role.Staff,
        telegram: InTelegram.None,
    },
    [StaffAction.OrderHandOverMany]: {
        confirm: Confirm.Always,
        personalData: false,
        role: Role.Staff,
        telegram: InTelegram.All,
    },
    [StaffAction.PickupClose]: {
        confirm: Confirm.Always,
        personalData: true,
        role: Role.Owner,
        telegram: InTelegram.All,
    },
    [StaffAction.PickupReopen]: {
        confirm: Confirm.Always,
        personalData: false,
        role: Role.Owner,
        telegram: InTelegram.All,
    },
    [StaffAction.PickupHours]: {
        confirm: Confirm.Sometimes,
        personalData: false,
        role: Role.Owner,
        telegram: InTelegram.None,
    },
    [StaffAction.OrderMove]: {
        confirm: Confirm.Always,
        personalData: false,
        role: Role.Owner,
        telegram: InTelegram.All,
    },
    [StaffAction.PrintAgain]: {
        confirm: Confirm.Never,
        personalData: false,
        role: Role.Staff,
        telegram: InTelegram.All,
    },
    [StaffAction.ReceiptDownload]: {
        confirm: Confirm.Never,
        personalData: true,
        role: Role.Staff,
        telegram: InTelegram.Part,
    },
    [StaffAction.FiguresDownload]: {
        confirm: Confirm.Never,
        personalData: false,
        role: Role.Staff,
        telegram: InTelegram.All,
    },
    [StaffAction.FiguresPeriod]: {
        confirm: Confirm.Never,
        personalData: false,
        role: Role.Owner,
        telegram: InTelegram.All,
    },
    [StaffAction.OrderRefund]: {
        confirm: Confirm.Always,
        personalData: true,
        role: Role.Owner,
        telegram: InTelegram.None,
    },
    [StaffAction.OrderEnter]: {
        confirm: Confirm.Always,
        personalData: true,
        role: Role.Owner,
        telegram: InTelegram.None,
    },
    [StaffAction.OrderChange]: {
        confirm: Confirm.Always,
        personalData: true,
        role: Role.Owner,
        telegram: InTelegram.None,
    },
    [StaffAction.TaxDownload]: {
        confirm: Confirm.Never,
        personalData: false,
        role: Role.Owner,
        telegram: InTelegram.None,
    },
    [StaffAction.TaxRate]: {
        confirm: Confirm.Always,
        personalData: false,
        role: Role.Owner,
        telegram: InTelegram.None,
    },
    [StaffAction.PersonExport]: {
        confirm: Confirm.Never,
        personalData: true,
        role: Role.Staff,
        telegram: InTelegram.None,
    },
    [StaffAction.PersonView]: {
        confirm: Confirm.Never,
        personalData: true,
        role: Role.Staff,
        telegram: InTelegram.All,
    },
    [StaffAction.PersonErase]: {
        confirm: Confirm.Always,
        personalData: true,
        role: Role.Staff,
        telegram: InTelegram.None,
    },
    [StaffAction.OrderingSwitch]: {
        confirm: Confirm.Always,
        personalData: false,
        role: Role.Owner,
        telegram: InTelegram.None,
    },
    [StaffAction.OrderingPass]: {
        confirm: Confirm.Always,
        personalData: false,
        role: Role.Owner,
        telegram: InTelegram.None,
    },
    [StaffAction.SpeedMeasure]: {
        confirm: Confirm.Sometimes,
        personalData: false,
        role: Role.Owner,
        telegram: InTelegram.None,
    },
    [StaffAction.OrderMail]: {
        confirm: Confirm.Never,
        personalData: true,
        role: Role.Staff,
        telegram: InTelegram.None,
    },
    [StaffAction.MessageRetry]: {
        confirm: Confirm.Never,
        personalData: false,
        role: Role.Owner,
        telegram: InTelegram.None,
    },
    [StaffAction.ReviewHandle]: {
        confirm: Confirm.Never,
        personalData: true,
        role: Role.Owner,
        telegram: InTelegram.None,
    },
    [StaffAction.CustomerCorrect]: {
        confirm: Confirm.Always,
        personalData: true,
        role: Role.Owner,
        telegram: InTelegram.None,
    },
    [StaffAction.CustomerClaim]: {
        confirm: Confirm.Always,
        personalData: true,
        role: Role.Owner,
        telegram: InTelegram.None,
    },
    [StaffAction.DishStock]: {
        confirm: Confirm.Never,
        personalData: false,
        role: Role.Owner,
        telegram: InTelegram.None,
    },
    [StaffAction.DishChoice]: {
        confirm: Confirm.Never,
        personalData: false,
        role: Role.Owner,
        telegram: InTelegram.None,
    },
    [StaffAction.CatalogueEdit]: {
        confirm: Confirm.Sometimes,
        personalData: false,
        role: Role.Owner,
        telegram: InTelegram.None,
    },
    [StaffAction.PrintStation]: {
        confirm: Confirm.Always,
        personalData: false,
        role: Role.Owner,
        telegram: InTelegram.None,
    },
    [StaffAction.PrintJob]: {
        confirm: Confirm.Sometimes,
        personalData: false,
        role: Role.Staff,
        telegram: InTelegram.None,
    },
    [StaffAction.StaffChange]: {
        confirm: Confirm.Always,
        personalData: true,
        role: Role.Owner,
        telegram: InTelegram.None,
    },
    [StaffAction.SettingsChange]: {
        confirm: Confirm.Sometimes,
        personalData: false,
        role: Role.Owner,
        telegram: InTelegram.None,
    },
    [StaffAction.GoogleConnect]: {
        confirm: Confirm.Never,
        personalData: false,
        role: Role.Owner,
        telegram: InTelegram.None,
    },
    [StaffAction.LogView]: {
        confirm: Confirm.Never,
        personalData: true,
        role: Role.Owner,
        telegram: InTelegram.Part,
    },
};
