enum OpeningStatusSelector {
    Status = '[data-mino-opening-status]',
    Day = '[data-mino-opening-days]',
}

const TODAY_CLASS = 'mino-hours__day--today';
const OPEN_ATTRIBUTE = 'data-mino-open';
const LONG_TEXT_LENGTH = 20;
const REFRESH_MS = 60_000;
const ISO_DAYS: Readonly<Record<string, number>> = {
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
    Sun: 7,
};

interface OpeningDay {
    open: string;
    close: string;
}

interface OpeningStatusData {
    timeZone: string;
    days: Record<string, OpeningDay | undefined>;
    closedDates: string[];
    openText: string;
    todayText: string;
    closedText: string;
}

interface ShopTime {
    date: string;
    day: number;
    time: string;
}

function shopTime(timeZone: string): ShopTime {
    const parts = new Map<string, string>(
        new Intl.DateTimeFormat('en-GB', {
            day: '2-digit',
            hour: '2-digit',
            hourCycle: 'h23',
            minute: '2-digit',
            month: '2-digit',
            timeZone,
            weekday: 'short',
            year: 'numeric',
        })
            .formatToParts(new Date())
            .map(({ type, value }) => [type, value]),
    );
    const part = (type: string): string => parts.get(type) ?? '';

    return {
        date: `${part('year')}-${part('month')}-${part('day')}`,
        day: ISO_DAYS[part('weekday')] ?? 0,
        time: `${part('hour')}:${part('minute')}`,
    };
}

export class OpeningStatus {
    private readonly data: OpeningStatusData;

    public constructor(private readonly element: HTMLElement) {
        this.data = JSON.parse(
            element.dataset.minoOpeningStatus ?? '',
        ) as OpeningStatusData;
    }

    public update(): void {
        const now = shopTime(this.data.timeZone);
        const isOpen = this.isOpen(now);
        const text = this.text(now, isOpen);
        this.element.toggleAttribute(OPEN_ATTRIBUTE, isOpen);
        if (this.element.textContent !== text) {
            this.element.textContent = text;
        }

        const longClass = this.element.dataset.minoOpeningStatusLong;
        if (longClass !== undefined) {
            this.element.classList.toggle(
                longClass,
                text.length > LONG_TEXT_LENGTH,
            );
        }

        for (const row of document.querySelectorAll<HTMLElement>(
            OpeningStatusSelector.Day,
        )) {
            const days = row.dataset.minoOpeningDays?.split(' ') ?? [];
            row.classList.toggle(TODAY_CLASS, days.includes(String(now.day)));
        }
    }

    private today(now: ShopTime): OpeningDay | undefined {
        return this.data.closedDates.includes(now.date)
            ? undefined
            : this.data.days[now.day];
    }

    private isOpen(now: ShopTime): boolean {
        const today = this.today(now);

        return (
            today !== undefined &&
            now.time >= today.open &&
            now.time < today.close
        );
    }

    private text(now: ShopTime, isOpen: boolean): string {
        const today = this.today(now);
        if (!today) {
            return this.data.closedText;
        }

        return (isOpen ? this.data.openText : this.data.todayText)
            .replace('%1$s', today.open)
            .replace('%2$s', today.close);
    }
}

function initOpeningStatus(): void {
    const statuses = Array.from(
        document.querySelectorAll<HTMLElement>(OpeningStatusSelector.Status),
    ).map((element) => new OpeningStatus(element));
    const update = (): void => statuses.forEach((status) => status.update());

    update();
    window.setInterval(update, REFRESH_MS);
    document.addEventListener('visibilitychange', update);
}

initOpeningStatus();
