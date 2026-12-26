import type {
    InferTypeOf,
    MedusaContainer,
} from '@medusajs/framework/types';
import { MedusaService } from '@medusajs/framework/utils';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { Day, Moment } from '@minomarkt/shared/shapes/basics';
import {
    BookingState,
    PickupTimeState,
} from '@minomarkt/shared/values/order';

import { SmallLock, underSmallLock } from '../../lib/locks.ts';
import { throwProblem } from '../../lib/problem.ts';
import { isHeld, laterEnd, type TimeSpan } from './count.ts';
import { PickupBooking } from './models/pickup-booking.ts';
import { PickupDay } from './models/pickup-day.ts';
import {
    chosenTimeOf,
    dayOfWanted,
    daysToOffer,
    judgeTime,
    type OfferedDay,
    offerDays,
    type PickupRules,
    type Situation,
    TimeRule,
    type WantedTime,
} from './times.ts';

export type Booking = InferTypeOf<typeof PickupBooking>;

export type BookingOwner =
    | { readonly cartId: string }
    | { readonly orderId: string };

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

function underDayLocks<Result>(
    scope: MedusaContainer,
    days: readonly Day[],
    work: () => Promise<Result>,
): Promise<Result> {
    const [first, ...others] = days;
    return first === undefined
        ? work()
        : underSmallLock(scope, SmallLock.pickup(first), () =>
              underDayLocks(scope, others, work),
          );
}

export class PickupService extends MedusaService({
    PickupBooking,
    PickupDay,
}) {
    async readDays({
        onlyDay,
        leaveOut,
        ...rules
    }: DaysRequest): Promise<OfferedDay[]> {
        const now = new Date();
        const own = leaveOut === null ? null : await this.findActive(leaveOut);
        const days = daysToOffer(now, rules.pickup.daysAhead, onlyDay);
        return offerDays(
            await this.readSituation(now, days, rules, own),
            onlyDay,
        );
    }

    async readState({
        wanted: place,
        leaveOut,
        ...rules
    }: TimeQuestion): Promise<PickupTimeState> {
        const now = new Date();
        const wanted = withDates(place);
        const own = leaveOut === null ? null : await this.findActive(leaveOut);
        const time = judgeTime(
            wanted,
            await this.readSituation(now, [dayOfWanted(wanted)], rules, own),
        );
        if (time === null) {
            return PickupTimeState.NotOffered;
        }
        return time.isFull && !isHeldAt(own, time, now)
            ? PickupTimeState.Full
            : PickupTimeState.Free;
    }

    take(
        scope: MedusaContainer,
        { owner, holdUntil, ...request }: TakeRequest,
    ): Promise<Booking> {
        const end = holdUntil === null ? null : new Date(holdUntil);
        return this.underLocks(
            scope,
            owner,
            [dayOfWanted(withDates(request.wanted))],
            async (own) => {
                const { holdsIt, ...place } = await this.judgePlace(
                    request,
                    own,
                );
                const booking = {
                    ...place,
                    hold_until:
                        holdsIt && own !== null
                            ? laterEnd(own.hold_until, end)
                            : end,
                };
                return own === null
                    ? this.createPickupBookings({
                          ...columnOf(owner),
                          ...booking,
                      })
                    : this.updatePickupBookings({ id: own.id, ...booking });
            },
        );
    }

    move(
        scope: MedusaContainer,
        { orderId, ...request }: MoveRequest,
    ): Promise<Booking> {
        return this.underLocks(
            scope,
            { orderId },
            [dayOfWanted(withDates(request.wanted))],
            async (own) => {
                if (own === null) {
                    return throwProblem(ProblemCode.NotFound, {});
                }
                const { holdsIt, ...place } = await this.judgePlace(
                    request,
                    own,
                );
                return holdsIt
                    ? own
                    : this.updatePickupBookings({ id: own.id, ...place });
            },
        );
    }

    giveOrder(
        scope: MedusaContainer,
        cartId: string,
        orderId: string,
    ): Promise<Booking | null> {
        return this.underLocks(scope, { cartId }, [], async (own) =>
            own === null || own.order_id === orderId
                ? own
                : this.updatePickupBookings({
                      id: own.id,
                      order_id: orderId,
                  }),
        );
    }

    extend(
        scope: MedusaContainer,
        owner: BookingOwner,
        holdUntil: Date | Moment,
    ): Promise<Booking | null> {
        return this.changeHold(scope, owner, new Date(holdUntil));
    }

    keep(
        scope: MedusaContainer,
        owner: BookingOwner,
    ): Promise<Booking | null> {
        return this.changeHold(scope, owner, null);
    }

    free(
        scope: MedusaContainer,
        owner: BookingOwner,
    ): Promise<Booking | null> {
        return this.underLocks(scope, owner, [], async (own) =>
            own === null ? null : this.markFreed(own),
        );
    }

    freeEnded(
        scope: MedusaContainer,
        owner: BookingOwner,
    ): Promise<Booking | null> {
        return this.underLocks(scope, owner, [], async (own) =>
            own === null || isHeld(own, new Date())
                ? null
                : this.markFreed(own),
        );
    }

    private changeHold(
        scope: MedusaContainer,
        owner: BookingOwner,
        holdUntil: Date | null,
    ): Promise<Booking | null> {
        return this.underLocks(scope, owner, [], async (own) =>
            own === null || !isHeld(own, new Date())
                ? null
                : this.updatePickupBookings({
                      id: own.id,
                      hold_until: laterEnd(own.hold_until, holdUntil),
                  }),
        );
    }

    private markFreed({ id }: Booking): Promise<Booking> {
        return this.updatePickupBookings({ id, state: BookingState.Freed });
    }

    private async underLocks<Result>(
        scope: MedusaContainer,
        owner: BookingOwner,
        otherDays: readonly Day[],
        work: (own: Booking | null) => Promise<Result>,
    ): Promise<Result> {
        const before = await this.findActive(owner);
        const days = [
            ...new Set(
                before === null ? otherDays : [...otherDays, before.day],
            ),
        ].sort();
        return underDayLocks(scope, days, async () => {
            const own = await this.findActive(owner);
            if (own !== null && !days.includes(own.day)) {
                return throwProblem(ProblemCode.Busy, {});
            }
            return work(own);
        });
    }

    private async findActive(owner: BookingOwner): Promise<Booking | null> {
        const [booking] = await this.listPickupBookings({
            ...columnOf(owner),
            state: BookingState.Active,
        });
        return booking ?? null;
    }

    private async readSituation(
        now: Date,
        days: Day[],
        rules: PickupRules,
        own: Booking | null,
    ): Promise<Situation> {
        const [otherDays, bookings] = await Promise.all([
            this.listPickupDays({ day: days }),
            this.listPickupBookings({
                day: days,
                state: BookingState.Active,
            }),
        ]);
        return {
            pickup: rules.pickup,
            hours: rules.hours,
            now,
            otherDays,
            bookings: bookings
                .filter(
                    (booking) => booking.id !== own?.id && isHeld(booking, now),
                )
                .map(({ starts_at, ends_at }) => ({
                    startsAt: starts_at,
                    endsAt: ends_at,
                })),
        };
    }

    private async judgePlace(
        { wanted: wantedPlace, mayGoOver, ...rules }: PlaceRequest,
        own: Booking | null,
    ) {
        const now = new Date();
        const wanted = withDates(wantedPlace);
        const day = dayOfWanted(wanted);
        const time = judgeTime(
            wanted,
            await this.readSituation(now, [day], rules, own),
        );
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
