import { unbroken } from '~/scripts/utils';

enum OpeningStatusSelector {
    Status = '[data-mino-opening-status]',
    Day = '[data-mino-opening-days]',
}

const TODAY_CLASS = 'mino-hours__day--today';
const OPEN_ATTRIBUTE = 'data-mino-open';
const KNOWN_ATTRIBUTE = 'data-mino-status-known';
const LONG_TEXT_LENGTH = 20;
const REFRESH_MS = 60_000;
const SUNDAY = 7;

interface OpeningDay {
    open: string;
    close: string;
}

interface OrderHint {
    days: Record<string, { from: string; until: string } | undefined>;
    todayText: string;
    tomorrowText: string;
}

interface ShopClock {
    changesAt: number | null;
    offset: number;
    offsetAfterChange: number;
}

interface OpeningStatusData {
    clock: ShopClock;
    days: Record<string, OpeningDay | undefined>;
    exceptions: Record<string, OpeningDay | null | undefined>;
    openText: string;
    todayText: string;
    tomorrowText: string;
    pastText: string;
    closedText: string;
    orderHint: OrderHint | null;
}

interface ShopTime {
    date: string;
    day: number;
    time: string;
}

function shopTime({
    changesAt,
    offset,
    offsetAfterChange,
}: ShopClock): ShopTime {
    const now = Date.now();
    const isChanged = changesAt !== null && now >= changesAt * 1000;
    const local = new Date(
        now + (isChanged ? offsetAfterChange : offset) * 1000,
    );
    const text = local.toISOString();

    return {
        date: text.slice(0, 10),
        day: local.getUTCDay() || SUNDAY,
        time: text.slice(11, 16),
    };
}

function dayAfter({ date, day, time }: ShopTime): ShopTime {
    const next = new Date(`${date}T12:00:00Z`);
    next.setUTCDate(next.getUTCDate() + 1);

    return {
        date: next.toISOString().slice(0, date.length),
        day: (day % 7) + 1,
        time,
    };
}

class OpeningStatus {
    private readonly data: OpeningStatusData;

    public constructor(private readonly element: HTMLElement) {
        this.data = JSON.parse(
            element.dataset.minoOpeningStatus ?? '',
        ) as OpeningStatusData;
    }

    public update(): void {
        const now = shopTime(this.data.clock);
        const isOpen = this.isOpen(now);
        const text = unbroken(this.text(now, isOpen));
        this.element.toggleAttribute(OPEN_ATTRIBUTE, isOpen);
        if (this.element.getAnimations().length > 0) {
            this.element.toggleAttribute(KNOWN_ATTRIBUTE, true);
        }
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
        const exception = this.data.exceptions[now.date];

        return exception === undefined
            ? this.data.days[now.day]
            : (exception ?? undefined);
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

        return this.withOrderHint(
            now.time < today.close
                ? this.withHours(
                      isOpen ? this.data.openText : this.data.todayText,
                      today,
                  )
                : this.afterClosing(now),
            now,
        );
    }

    private afterClosing(now: ShopTime): string {
        const tomorrow = this.today(dayAfter(now));

        return tomorrow
            ? this.withHours(this.data.tomorrowText, tomorrow)
            : this.data.pastText;
    }

    private withOrderHint(status: string, now: ShopTime): string {
        const hint = this.data.orderHint;
        const limit = hint?.days[now.day];
        const isException = this.data.exceptions[now.date] !== undefined;
        if (!hint || !limit || isException || now.time < limit.from) {
            return status;
        }
        if (now.time < limit.until) {
            return `${status}. ${hint.todayText.replace('%s', limit.until)}`;
        }

        const tomorrow = this.today(dayAfter(now));

        return tomorrow ? this.withHours(hint.tomorrowText, tomorrow) : status;
    }

    private withHours(text: string, { close, open }: OpeningDay): string {
        return text.replace('%1$s', open).replace('%2$s', close);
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
