import { LockMode } from '@medusajs/framework/mikro-orm/core';
import type {
    Context,
    DAL,
    FindConfig,
    InferTypeOf,
    MedusaContainer,
} from '@medusajs/framework/types';
import { MedusaService } from '@medusajs/framework/utils';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { Day, Moment } from '@minomarkt/shared/shapes/basics';
import { BookingState, PickupTimeState } from '@minomarkt/shared/values/order';

import { lockedTransaction } from '~/lib/locked-transaction';
import { SmallLock } from '~/lib/locks';
import { throwProblem } from '~/lib/problem';

import { isHeld, laterEnd, type TimeSpan } from './count';
import { PickupBooking } from './models/pickup-booking';
import { PickupDay } from './models/pickup-day';
import type { MoveNote, StoredMove } from './stored-move';
import {
    chosenTimeOf,
    dayOfWanted,
    daysToOffer,
    judgeTime,
    offerDays,
    type OfferedDay,
    openHoursOf,
    type PickupRules,
    type Situation,
    TimeRule,
    type WantedTime,
} from './times';

type BookingRow = InferTypeOf<typeof PickupBooking>;

export type Booking = Omit<
    BookingRow,
    'created_at' | 'updated_at' | 'deleted_at' | 'last_move'
>;

export type MovedBooking = Booking & Pick<BookingRow, 'last_move'>;

type DayRow = InferTypeOf<typeof PickupDay>;

export type StoredDay = Pick<
    DayRow,
    'closed' | 'closes' | 'day' | 'opens' | 'person' | 'reason'
> & { readonly closed_at?: Date | string | null };

export interface ChangedDay {
    readonly before: StoredDay | null;
    readonly changedBefore: Date | null;
    readonly isChanged: boolean;
    readonly orderIds: readonly string[];
}

export type BookedPlace = Pick<
    MovedBooking,
    | 'day'
    | 'ends_at'
    | 'id'
    | 'last_move'
    | 'over_limit'
    | 'person'
    | 'starts_at'
>;

const FOR_CHANGE: FindConfig<BookingRow> = {
    options: { lockMode: LockMode.PESSIMISTIC_WRITE },
};

export type BookingOwner =
    { readonly cartId: string } | { readonly orderId: string };

type OfferedWish = Extract<WantedTime, { rule: typeof TimeRule.Offered }>;

export type WantedPlace =
    | OfferedWish
    | {
          readonly rule: Exclude<WantedTime, OfferedWish>['rule'];
          readonly startsAt: Date | Moment;
          readonly endsAt: Date | Moment;
      };

export interface PlaceRequest extends PickupRules {
    readonly wanted: WantedPlace;
    readonly mayGoOver: { readonly person: string | null } | null;
}

export interface TakeRequest extends PlaceRequest {
    readonly owner: BookingOwner;
    readonly holdUntil: Date | Moment | null;
}

export interface MoveRequest extends PlaceRequest {
    readonly note: MoveNote;
    readonly orderId: string;
}

export interface DaysRequest extends PickupRules {
    readonly onlyDay: Day | null;
    readonly leaveOut: BookingOwner | null;
}

export interface TimeQuestion extends PickupRules {
    readonly wanted: WantedPlace;
    readonly leaveOut: BookingOwner | null;
}

type PlaceTaken = Pick<
    Booking,
    | 'cart_id'
    | 'ends_at'
    | 'hold_until'
    | 'id'
    | 'order_id'
    | 'starts_at'
    | 'state'
>;

interface BookedDays {
    readonly bookings: readonly PlaceTaken[];
    readonly otherDays: readonly DayRow[];
}

export interface DaysAsStored {
    readonly offered: OfferedDay[];
    readonly stored: readonly DayRow[];
}

function storedDayOf({
    closed,
    closed_at,
    closes,
    day,
    opens,
    person,
    reason,
    updated_at,
}: DayRow): StoredDay {
    return {
        closed,
        closed_at: closed ? (closed_at ?? updated_at) : null,
        closes,
        day,
        opens,
        person,
        reason,
    };
}

function momentOfClosing({ closed, closed_at: at }: StoredDay): Date | null {
    if (!closed) {
        return null;
    }
    return at == null ? new Date() : new Date(at);
}

function isOf({ cart_id, order_id }: PlaceTaken, owner: BookingOwner): boolean {
    return 'cartId' in owner
        ? cart_id === owner.cartId
        : order_id === owner.orderId;
}

function columnOf(owner: BookingOwner) {
    return 'cartId' in owner
        ? { cart_id: owner.cartId }
        : { order_id: owner.orderId };
}

function withDates(wanted: WantedPlace): WantedTime {
    return wanted.rule === TimeRule.Offered
        ? wanted
        : {
              rule: wanted.rule,
              startsAt: new Date(wanted.startsAt),
              endsAt: new Date(wanted.endsAt),
          };
}

function isHeldAt(
    own: Booking | null,
    { startsAt, endsAt }: TimeSpan,
    now: Date,
): own is Booking {
    return (
        own !== null &&
        isHeld(own, now) &&
        own.starts_at.getTime() === startsAt.getTime() &&
        own.ends_at.getTime() === endsAt.getTime()
    );
}

function situationOf(
    now: Date,
    { hours, pickup }: PickupRules,
    own: Pick<Booking, 'id'> | null,
    { bookings, otherDays }: BookedDays,
): Situation {
    return {
        pickup,
        hours,
        now,
        otherDays,
        bookings: bookings
            .filter((booking) => booking.id !== own?.id && isHeld(booking, now))
            .map(({ starts_at, ends_at }) => ({
                startsAt: starts_at,
                endsAt: ends_at,
            })),
    };
}

export class PickupService extends MedusaService({
    PickupBooking,
    PickupDay,
}) {
    protected readonly baseRepository_: DAL.RepositoryService;

    constructor(container: { baseRepository: DAL.RepositoryService }) {
        super(container);
        this.baseRepository_ = container.baseRepository;
    }

    async readDays(request: DaysRequest): Promise<OfferedDay[]> {
        return (await this.readDaysAsStored(request)).offered;
    }

    async readDaysAsStored({
        onlyDay,
        leaveOut,
        ...rules
    }: DaysRequest): Promise<DaysAsStored> {
        const now = new Date();
        const days =
            onlyDay === null
                ? daysToOffer(now, rules.pickup.daysAhead, null)
                : [onlyDay];
        const booked = await this.readBooked(days);
        const own =
            leaveOut === null
                ? null
                : booked.bookings.find((booking) => isOf(booking, leaveOut));
        return {
            offered: offerDays(
                situationOf(now, rules, own ?? null, booked),
                onlyDay,
            ),
            stored: booked.otherDays,
        };
    }

    async readState({
        wanted: place,
        leaveOut,
        ...rules
    }: TimeQuestion): Promise<PickupTimeState> {
        const now = new Date();
        const wanted = withDates(place);
        const [own, booked] = await Promise.all([
            leaveOut === null ? null : this.findActive(leaveOut, {}),
            this.readBooked([dayOfWanted(wanted)]),
        ]);
        const time = judgeTime(wanted, situationOf(now, rules, own, booked));
        if (time === null) {
            return PickupTimeState.NotOffered;
        }
        return time.isFull && !isHeldAt(own, time, now)
            ? PickupTimeState.Full
            : PickupTimeState.Free;
    }

    async isClosedOn(
        day: Day,
        { hours }: Pick<PickupRules, 'hours'>,
    ): Promise<boolean> {
        const otherDays = await this.listPickupDays({ day });
        return openHoursOf(day, { hours, otherDays }) === null;
    }

    take(
        scope: MedusaContainer,
        { owner, holdUntil, ...request }: TakeRequest,
    ): Promise<Booking> {
        const end = holdUntil === null ? null : new Date(holdUntil);
        return this.changeDay(
            scope,
            dayOfWanted(withDates(request.wanted)),
            async (context) => {
                const own = await this.findOwnForChange(owner, context);
                const { holdsIt, ...place } = await this.judgePlace(
                    request,
                    own,
                    context,
                );
                if (own === null) {
                    return this.createPickupBookings(
                        {
                            cart_id: null,
                            order_id: null,
                            ...columnOf(owner),
                            ...place,
                            hold_until: end,
                            state: BookingState.Active,
                        },
                        context,
                    );
                }
                return this.updatePickupBookings(
                    {
                        id: own.id,
                        ...place,
                        hold_until: holdsIt
                            ? laterEnd(own.hold_until, end)
                            : end,
                    },
                    context,
                );
            },
        );
    }

    move(
        scope: MedusaContainer,
        { note, orderId, ...request }: MoveRequest,
    ): Promise<MovedBooking> {
        return this.changeDay(
            scope,
            dayOfWanted(withDates(request.wanted)),
            async (context) => {
                const own = await this.findOwnForChange({ orderId }, context);
                if (own === null) {
                    return throwProblem(ProblemCode.NotFound, {});
                }
                const { holdsIt: _holdsIt, ...place } = await this.judgePlace(
                    request,
                    own,
                    context,
                );
                const move: StoredMove = {
                    ...note,
                    at: new Date().toISOString(),
                    full: place.over_limit,
                    newStart: place.starts_at.toISOString(),
                    oldStart: own.starts_at.toISOString(),
                };
                return this.updatePickupBookings(
                    { id: own.id, ...place, last_move: move },
                    context,
                );
            },
        );
    }

    async putBack(scope: MedusaContainer, place: BookedPlace): Promise<void> {
        await this.changeDay(scope, place.day, (context) =>
            this.updatePickupBookings(place, context),
        );
    }

    async bringBack(scope: MedusaContainer, orderId: string): Promise<void> {
        const [last] = await this.listPickupBookings(
            { order_id: orderId },
            { order: { created_at: 'DESC', id: 'DESC' }, take: 1 },
        );
        if (last?.state === BookingState.Freed) {
            await this.changeDay(scope, last.day, (context) =>
                this.updatePickupBookings(
                    { id: last.id, state: BookingState.Active },
                    context,
                ),
            );
        }
    }

    saveDay(
        scope: MedusaContainer,
        day: Day,
        change: (stored: StoredDay | null) => StoredDay | null,
    ): Promise<ChangedDay> {
        return this.changeDay(scope, day, async (context) => {
            const [row] = await this.listPickupDays({ day }, {}, context);
            const before = row === undefined ? null : storedDayOf(row);
            const after = change(before);
            const isChanged = after !== before;
            if (isChanged && after === null) {
                await this.deletePickupDays({ day }, context);
            } else if (isChanged && after !== null) {
                const wanted = { ...after, closed_at: momentOfClosing(after) };
                await (row === undefined
                    ? this.createPickupDays(wanted, context)
                    : this.updatePickupDays(
                          { id: row.id, ...wanted },
                          context,
                      ));
            }
            const now = new Date();
            const bookings = await this.listPickupBookings(
                { day, state: BookingState.Active, order_id: { $ne: null } },
                { order: { starts_at: 'ASC', id: 'ASC' } },
                context,
            );
            return {
                before,
                changedBefore: row?.updated_at ?? null,
                isChanged,
                orderIds: bookings.flatMap((booking) =>
                    booking.order_id !== null && isHeld(booking, now)
                        ? [booking.order_id]
                        : [],
                ),
            };
        });
    }

    giveOrder(
        scope: MedusaContainer,
        cartId: string,
        orderId: string,
    ): Promise<Booking | null> {
        return this.changeOwn(scope, { cartId }, async (own, context) =>
            own.order_id === orderId
                ? own
                : this.updatePickupBookings(
                      { id: own.id, order_id: orderId },
                      context,
                  ),
        );
    }

    extend(
        scope: MedusaContainer,
        owner: BookingOwner,
        holdUntil: Date | Moment,
    ): Promise<Booking | null> {
        return this.changeHold(scope, owner, new Date(holdUntil));
    }

    keep(scope: MedusaContainer, owner: BookingOwner): Promise<Booking | null> {
        return this.changeHold(scope, owner, null);
    }

    free(scope: MedusaContainer, owner: BookingOwner): Promise<Booking | null> {
        return this.changeOwn(scope, owner, async (own, context) =>
            this.markFreed(own, context),
        );
    }

    freeEnded(
        scope: MedusaContainer,
        owner: BookingOwner,
    ): Promise<Booking | null> {
        return this.changeOwn(scope, owner, async (own, context) =>
            isHeld(own, new Date()) ? null : this.markFreed(own, context),
        );
    }

    private changeHold(
        scope: MedusaContainer,
        owner: BookingOwner,
        holdUntil: Date | null,
    ): Promise<Booking | null> {
        return this.changeOwn(scope, owner, async (own, context) =>
            isHeld(own, new Date())
                ? this.updatePickupBookings(
                      {
                          id: own.id,
                          hold_until: laterEnd(own.hold_until, holdUntil),
                      },
                      context,
                  )
                : null,
        );
    }

    private markFreed({ id }: Booking, context: Context): Promise<Booking> {
        return this.updatePickupBookings(
            { id, state: BookingState.Freed },
            context,
        );
    }

    private changeDay<Result>(
        scope: MedusaContainer,
        day: Day,
        work: (context: Context) => Promise<Result>,
    ): Promise<Result> {
        return lockedTransaction(
            scope,
            SmallLock.pickup(day),
            this.baseRepository_,
            work,
        );
    }

    private async changeOwn(
        scope: MedusaContainer,
        owner: BookingOwner,
        work: (own: Booking, context: Context) => Promise<Booking | null>,
    ): Promise<Booking | null> {
        const before = await this.findActive(owner, {});
        if (before === null) {
            return null;
        }
        return this.changeDay(scope, before.day, async (context) => {
            const own = await this.findOwnForChange(owner, context);
            if (own === null) {
                return null;
            }
            return own.day === before.day
                ? work(own, context)
                : throwProblem(ProblemCode.Busy, {});
        });
    }

    private findOwnForChange(
        owner: BookingOwner,
        context: Context,
    ): Promise<Booking | null> {
        return this.findActive(owner, context, { ...FOR_CHANGE });
    }

    private async findActive(
        owner: BookingOwner,
        context: Context,
        config: FindConfig<BookingRow> = {},
    ): Promise<Booking | null> {
        const [booking] = await this.listPickupBookings(
            { ...columnOf(owner), state: BookingState.Active },
            config,
            context,
        );
        return booking ?? null;
    }

    private async readBooked(days: Day[]): Promise<BookedDays> {
        const [otherDays, bookings] = await Promise.all([
            this.listPickupDays({ day: days }),
            this.listPickupBookings(
                { day: days, state: BookingState.Active },
                {
                    select: [
                        'id',
                        'cart_id',
                        'ends_at',
                        'hold_until',
                        'order_id',
                        'starts_at',
                        'state',
                    ],
                },
            ),
        ]);
        return { bookings, otherDays };
    }

    private async judgePlace(
        { wanted: wantedPlace, mayGoOver, ...rules }: PlaceRequest,
        own: Booking | null,
        context: Context,
    ) {
        const now = new Date();
        const wanted = withDates(wantedPlace);
        const day = dayOfWanted(wanted);
        const otherDays = await this.listPickupDays({ day }, {}, context);
        const bookings = await this.listPickupBookings(
            { day, state: BookingState.Active },
            {},
            context,
        );
        const situation = situationOf(now, rules, own, {
            bookings,
            otherDays,
        });
        const time = judgeTime(wanted, situation);
        if (time === null && openHoursOf(day, situation) === null) {
            return throwProblem(ProblemCode.DayClosed, { day });
        }
        const label =
            wanted.rule === TimeRule.Offered
                ? wanted.chosen
                : chosenTimeOf(wanted);
        if (time === null) {
            return throwProblem(ProblemCode.TimeNotOffered, label);
        }
        const place = {
            day,
            starts_at: time.startsAt,
            ends_at: time.endsAt,
        };
        if (isHeldAt(own, time, now)) {
            return {
                ...place,
                over_limit: own.over_limit,
                person: own.person,
                holdsIt: true,
            };
        }
        if (time.isFull && mayGoOver === null) {
            return throwProblem(ProblemCode.TimeFull, label);
        }
        return {
            ...place,
            over_limit: time.isFull,
            person: time.isFull ? (mayGoOver?.person ?? null) : null,
            holdsIt: false,
        };
    }
}
