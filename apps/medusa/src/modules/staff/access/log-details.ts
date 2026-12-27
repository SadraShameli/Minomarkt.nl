import { ProblemCode } from '@minomarkt/shared/problems';
import {
    Cents,
    ClockTime,
    Day,
    Moment,
    VatRate,
} from '@minomarkt/shared/shapes/basics';
import {
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';
import {
    CancelCause,
    DocumentKind,
    JobState,
    OrderState,
    PaperLayout,
    RefundWay,
    VatClass,
    WayToPay,
} from '@minomarkt/shared/values/order';
import { ReviewState, Role } from '@minomarkt/shared/values/people';
import { FormKind, RequestAction } from '@minomarkt/shared/values/requests';
import {
    ReportFileType,
    SettingGroup,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';
import * as z from 'zod';


export const TelegramRefusal = {
    ChatOff: 'chat_off',
    NotLinked: 'not_linked',
} as const;

export type TelegramRefusal =
    (typeof TelegramRefusal)[keyof typeof TelegramRefusal];

export const LoggedAction = {
    ...StaffAction,
    AddressOpen: 'address.open',
    ChatMessage: 'chat.message',
} as const;

export type LoggedAction = (typeof LoggedAction)[keyof typeof LoggedAction];

const MOST_IN_ONE_ROW = 200;

const LogId = z.string().regex(/^(?![\d-]{9,}$)[\w:-]{1,200}$/);

export const LogSubject = z.union([Day, LogId]);

const FieldName = z.string().regex(/^(?![\d.:-]+$)[\w.:-]{1,120}$/);

const CouponCode = z.string().regex(/^[a-z0-9][\w-]{2,31}$/i);

const PlainWord = /^[a-z-]{1,40}$/i;

const count = z.int().nonnegative();

const ids = z.array(LogId).max(MOST_IN_ONE_ROW);

const fields = z.array(FieldName).max(MOST_IN_ONE_ROW);

const period = { from: Day, until: Day };

const move = { oldStart: Moment, newStart: Moment };

const step = { from: z.enum(OrderState), to: z.enum(OrderState) };

const maskedAddress = z.string().transform((address) =>
    address
        .split('/')
        .map((part) => (part === '' || PlainWord.test(part) ? part : ':id'))
        .join('/')
        .slice(0, MOST_IN_ONE_ROW),
);

function details<Shape extends z.ZodRawShape>(shape: Shape) {
    return z
        .strictObject({
            ...shape,
            changed: z.boolean(),
            problem: z.enum(ProblemCode),
        })
        .partial();
}

export const LOG_DETAILS = {
    [LoggedAction.AvailabilitySet]: details({
        on: z.boolean(),
        untilTomorrow: z.boolean(),
    }),
    [LoggedAction.SystemRefresh]: details({
        emptied: count,
        unanswered: count,
    }),
    [LoggedAction.SystemRestart]: details({ programs: ids }),
    [LoggedAction.JobRun]: details({}),
    [LoggedAction.TelegramCommands]: details({ bot: LogId }),
    [LoggedAction.TelegramConnect]: details({ bot: LogId }),
    [LoggedAction.CouponMake]: details({
        code: CouponCode,
        isNew: z.boolean(),
        amountCents: Cents,
        percent: z.number().min(0).max(100),
        minimumCents: Cents.nullable(),
        timesInTotal: count.nullable(),
        endsAt: Moment.nullable(),
        fields,
    }),
    [LoggedAction.CouponStop]: details({ code: CouponCode }),
    [LoggedAction.CouponRemove]: details({ code: CouponCode }),
    [LoggedAction.RequestHandle]: details({
        action: z.enum(RequestAction),
        form: z.enum(FormKind),
        assignedTo: LogId,
    }),
    [LoggedAction.PointsCorrect]: details({
        points: z.int(),
        balance: z.int(),
        orderId: LogId,
    }),
    [LoggedAction.OrderCancel]: details({
        cause: z.enum(CancelCause),
        from: z.enum(OrderState),
        refundCents: Cents,
    }),
    [LoggedAction.OrderDelay]: details({ minutes: count, ...move }),
    [LoggedAction.OrderNote]: details({ noteId: LogId }),
    [LoggedAction.OrderStep]: details(step),
    [LoggedAction.OrderStepMany]: details({
        orders: ids,
        skipped: ids,
        to: z.enum(OrderState),
    }),
    [LoggedAction.OrderCorrectStep]: details(step),
    [LoggedAction.OrderCancelMany]: details({
        orders: ids,
        skipped: ids,
        refundCents: Cents,
    }),
    [LoggedAction.OrderHandOverMany]: details({ orders: ids, skipped: ids }),
    [LoggedAction.PickupClose]: details({ orders: count }),
    [LoggedAction.PickupReopen]: details({}),
    [LoggedAction.PickupHours]: details({
        opens: ClockTime.nullable(),
        closes: ClockTime.nullable(),
        orders: count,
    }),
    [LoggedAction.OrderMove]: details({ ...move, full: z.boolean() }),
    [LoggedAction.PrintAgain]: details({
        jobId: LogId,
        stationId: LogId,
        paper: z.enum(PaperLayout),
    }),
    [LoggedAction.ReceiptDownload]: details({
        documentId: LogId,
        kind: z.enum(DocumentKind),
        paper: z.enum(PaperLayout),
    }),
    [LoggedAction.FiguresDownload]: details({
        ...period,
        report: LogId,
        type: z.enum(ReportFileType),
    }),
    [LoggedAction.FiguresPeriod]: details({ ...period, report: LogId }),
    [LoggedAction.OrderRefund]: details({
        refundId: LogId,
        amountCents: Cents,
        way: z.enum(RefundWay),
        lines: count,
    }),
    [LoggedAction.OrderEnter]: details({
        orderId: LogId,
        totalCents: Cents,
        way: z.enum(WayToPay),
        start: Moment,
    }),
    [LoggedAction.OrderChange]: details({
        changeId: LogId,
        oldCents: Cents,
        newCents: Cents,
        fields,
    }),
    [LoggedAction.TaxDownload]: details({
        ...period,
        type: z.enum(ReportFileType),
    }),
    [LoggedAction.TaxRate]: details({
        vatClass: z.enum(VatClass),
        rate: VatRate,
        startsOn: Day,
    }),
    [LoggedAction.PersonExport]: details({ requestId: LogId }),
    [LoggedAction.PersonView]: details({ screen: LogId }),
    [LoggedAction.PersonErase]: details({
        requestId: LogId,
        waitsForOrders: z.boolean(),
    }),
    [LoggedAction.OrderingSwitch]: details({
        on: z.boolean(),
        reopensAt: Moment.nullable(),
        versionId: LogId,
    }),
    [LoggedAction.OrderingPass]: details({ endsAt: Moment }),
    [LoggedAction.OrderMail]: details({
        kind: z.enum(MessageKind),
        messageId: LogId,
    }),
    [LoggedAction.MessageRetry]: details({
        kind: LogId,
        channel: z.enum(MessageChannel),
    }),
    [LoggedAction.ReviewHandle]: details({
        state: z.enum(ReviewState),
        answered: z.boolean(),
    }),
    [LoggedAction.CustomerCorrect]: details({
        work: FieldName,
        fields,
        addressId: LogId,
    }),
    [LoggedAction.CustomerClaim]: details({
        orders: ids,
        points: z.int(),
    }),
    [LoggedAction.DishStock]: details({
        variantId: LogId,
        oldNumber: z.int().nullable(),
        newNumber: z.int().nullable(),
    }),
    [LoggedAction.DishChoice]: details({ groups: ids, choices: ids }),
    [LoggedAction.CatalogueEdit]: details({
        work: FieldName,
        fields,
        items: ids,
        versionId: LogId,
    }),
    [LoggedAction.PrintStation]: details({
        work: FieldName,
        paper: z.enum(PaperLayout),
    }),
    [LoggedAction.PrintJob]: details({
        work: FieldName,
        orderId: LogId,
        from: z.enum(JobState),
    }),
    [LoggedAction.StaffChange]: details({
        work: FieldName,
        role: z.enum(Role),
        on: z.boolean(),
        fields,
    }),
    [LoggedAction.SettingsChange]: details({
        group: z.enum(SettingGroup),
        fields,
        versionId: LogId,
    }),
    [LoggedAction.GoogleConnect]: details({ permission: LogId }),
    [LoggedAction.LogView]: details({
        filters: fields,
        type: z.enum(ReportFileType),
    }),
    [LoggedAction.AddressOpen]: details({
        address: maskedAddress,
        method: z.enum([
            'DELETE',
            'GET',
            'HEAD',
            'OPTIONS',
            'PATCH',
            'POST',
            'PUT',
        ]),
    }),
    [LoggedAction.ChatMessage]: details({
        reason: z.enum(TelegramRefusal),
        isPrivate: z.boolean(),
    }),
} as const satisfies Readonly<Record<LoggedAction, z.ZodType>>;

export type LogDetails<Action extends LoggedAction> = z.input<
    (typeof LOG_DETAILS)[Action]
>;
