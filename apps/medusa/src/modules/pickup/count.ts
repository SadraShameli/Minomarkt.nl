import { BookingState } from '@minomarkt/shared/values/order';

export interface TimeSpan {
    readonly startsAt: Date;
    readonly endsAt: Date;
}

export interface Hold {
    readonly state: BookingState;
    readonly hold_until: Date | null;
}

export function isHeld({ state, hold_until }: Hold, now: Date): boolean {
    return (
        state === BookingState.Active &&
        (hold_until === null || hold_until > now)
    );
}

export function laterEnd(one: Date | null, other: Date | null): Date | null {
    if (one === null || other === null) {
        return null;
    }
    return one > other ? one : other;
}

export function countBusiest(
    { startsAt, endsAt }: TimeSpan,
    bookings: readonly TimeSpan[],
): number {
    const from = startsAt.getTime();
    const until = endsAt.getTime();
    const overlapping = bookings.filter(
        (booking) =>
            booking.startsAt.getTime() < until &&
            booking.endsAt.getTime() > from,
    );
    const moments = [
        startsAt,
        ...overlapping
            .map((booking) => booking.startsAt)
            .filter((moment) => moment > startsAt),
    ];
    return Math.max(
        ...moments.map(
            (moment) =>
                overlapping.filter(
                    (booking) =>
                        booking.startsAt <= moment && booking.endsAt > moment,
                ).length,
        ),
    );
}
