import type {
    BusinessDetails,
    OpeningDay,
    OpeningGroup,
} from '~/scripts/menu-book-tv/types';

import type { Labels } from './Labels';

import { MenuLabel } from './MenuLabel';

const WEEK = [
    MenuLabel.Monday,
    MenuLabel.Tuesday,
    MenuLabel.Wednesday,
    MenuLabel.Thursday,
    MenuLabel.Friday,
    MenuLabel.Saturday,
    MenuLabel.Sunday,
] as const;

export interface OpeningRow {
    days: string;
    hours: string;
}

export class Business {
    constructor(
        private readonly details: BusinessDetails,
        private readonly labels: Labels,
    ) {}

    get phone(): string {
        const digits = this.details.phone.replace(/\D/g, '');
        if (digits.length !== 10) {
            return this.details.phone;
        }
        return digits.startsWith('06')
            ? `${digits.slice(0, 2)} ${digits.slice(2, 6)} ${digits.slice(6)}`
            : `${digits.slice(0, 3)} ${digits.slice(3, 6)} ${digits.slice(6)}`;
    }

    get name(): string {
        return this.details.name;
    }

    get email(): string {
        return this.details.email;
    }

    get addressLine(): string {
        const town = [this.details.postcode, this.details.city]
            .filter((part) => part !== '')
            .join(' ');
        return [this.details.street, town]
            .filter((part) => part !== '')
            .join(', ');
    }

    get streetAndCity(): string {
        return [this.details.street, this.details.city]
            .filter((part) => part !== '')
            .join(', ');
    }

    get locality(): string {
        const value = this.details.locality;
        return value.charAt(0).toUpperCase() + value.slice(1);
    }

    get deliveryUrl(): string {
        return this.details.deliveryUrl;
    }

    get storePhoto(): BusinessDetails['storePhoto'] {
        return this.details.storePhoto;
    }

    get openingGroups(): readonly OpeningGroup[] {
        return this.details.openingHours.filter(
            (group) => group.days.length > 0,
        );
    }

    get pickupGroup(): OpeningGroup | null {
        const groups = this.openingGroups;
        return groups.find((group) => group.pickup) ?? groups[0] ?? null;
    }

    rows(group: OpeningGroup): OpeningRow[] {
        const days = [...group.days].sort((a, b) => a.weekday - b.weekday);
        const hours = days.map((day) => this.hoursOf(day));
        if (days.length === WEEK.length && new Set(hours).size === 1) {
            return [
                {
                    days: this.labels.text(MenuLabel.EveryDay),
                    hours: hours[0] ?? '',
                },
            ];
        }

        const rows: OpeningRow[] = [];
        let start = 0;
        for (let index = 1; index <= days.length; index++) {
            const previous = days[index - 1];
            const current = days[index];
            const continues =
                previous !== undefined &&
                current !== undefined &&
                current.weekday === previous.weekday + 1 &&
                hours[index] === hours[start];
            if (!continues) {
                rows.push({
                    days: this.dayRange(days[start], previous),
                    hours: hours[start] ?? '',
                });
                start = index;
            }
        }
        return rows;
    }

    private hoursOf(day: OpeningDay): string {
        return day.closed
            ? this.labels.text(MenuLabel.Closed)
            : `${day.open} – ${day.close}`;
    }

    private dayRange(
        first: OpeningDay | undefined,
        last: OpeningDay | undefined,
    ): string {
        if (first === undefined || last === undefined) {
            return '';
        }
        if (first.weekday === last.weekday) {
            return this.dayName(first);
        }
        const joiner =
            last.weekday - first.weekday === 1
                ? this.labels.text(MenuLabel.DayAnd)
                : this.labels.text(MenuLabel.DayThrough);
        return `${this.dayName(first)} ${joiner} ${this.dayName(last)}`;
    }

    private dayName(day: OpeningDay): string {
        const label = WEEK[day.weekday - 1];
        return label === undefined ? '' : this.labels.text(label);
    }
}
