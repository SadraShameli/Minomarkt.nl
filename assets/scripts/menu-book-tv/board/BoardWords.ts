import type { FileType } from '~/scripts/menu-book-tv/format';

import {
    ImageNotLoadedError,
    ScreenCaptureError,
} from '~/scripts/menu-book-tv/errors';
import { ScreenPurpose } from '~/scripts/menu-book-tv/format';
import { type Labels, MenuLabel } from '~/scripts/menu-book-tv/menu';

import type { BoardScreen } from './BoardScreen';
import type { DesignScreens } from './DesignScreens';

const GROUP_LABELS: Readonly<Record<ScreenPurpose, MenuLabel>> = {
    [ScreenPurpose.Tv]: MenuLabel.GroupTv,
    [ScreenPurpose.Print]: MenuLabel.GroupPrint,
    [ScreenPurpose.Fold]: MenuLabel.GroupFold,
};

export class BoardWords {
    constructor(private readonly labels: Labels) {}

    group(purpose: ScreenPurpose): string {
        return this.labels.text(GROUP_LABELS[purpose]);
    }

    count(screens: readonly BoardScreen[]): string {
        const tv = screens.filter(({ format }) => format.page === null).length;
        const pages = screens.length - tv;
        const parts = [
            tv > 0 ? this.amount(tv, true) : '',
            pages > 0 ? this.amount(pages, false) : '',
        ].filter((part) => part !== '');

        return parts.join(` ${this.labels.text(MenuLabel.DayAnd)} `);
    }

    size(design: DesignScreens): [string, string] {
        return [
            `${this.count(design.screens)},`,
            this.labels.text(design.sizeLabel),
        ];
    }

    kinds({ onlyKinds }: DesignScreens): string {
        if (onlyKinds.length === 0) {
            return this.labels.text(MenuLabel.CardWhole);
        }
        const and = ` ${this.labels.text(MenuLabel.DayAnd)} `;

        return this.labels.fill(
            MenuLabel.CardOnly,
            new Intl.ListFormat('nl').format(
                onlyKinds.flatMap((name) =>
                    name.toLocaleLowerCase('nl').split(and),
                ),
            ),
        );
    }

    hint([first]: readonly DesignScreens[]): string {
        return this.labels.fill(
            MenuLabel.ReceiptHint,
            first === undefined
                ? this.labels.text(MenuLabel.CardAdd)
                : this.addAll(first),
        );
    }

    addAll(design: DesignScreens): string {
        const total = design.screens.length;
        if (total === 1) {
            return this.labels.text(MenuLabel.CardAdd);
        }

        return total === 2
            ? this.labels.text(MenuLabel.CardAddBoth)
            : this.labels.fill(MenuLabel.CardAddAll, total);
    }

    one(design: DesignScreens, isChosen: boolean): string {
        if (design.isForTv) {
            return this.labels.text(
                isChosen ? MenuLabel.CardRemoveScreen : MenuLabel.CardAddScreen,
            );
        }

        return this.labels.text(
            isChosen ? MenuLabel.CardRemovePage : MenuLabel.CardAddPage,
        );
    }

    share(design: DesignScreens, screens: readonly BoardScreen[]): string {
        const total = design.screens.length;
        if (screens.length === total) {
            return total === 1
                ? this.count(screens)
                : this.labels.fill(MenuLabel.ReceiptWhole, this.count(screens));
        }

        return this.labels.fill(
            MenuLabel.ReceiptPart,
            screens.length,
            this.count(design.screens),
        );
    }

    files(
        screens: readonly BoardScreen[],
        printTypes: readonly FileType[],
    ): string {
        const isPrinted = screens.some(({ format }) => format.page !== null);
        if (!isPrinted) {
            return `${screens.length} PNG`;
        }

        return printTypes
            .map(({ label, paged }) => `${paged ? 1 : screens.length} ${label}`)
            .join(` ${this.labels.text(MenuLabel.DayAnd)} `);
    }

    failure(screen: BoardScreen, cause: unknown): string {
        const place = `${screen.design.title} ${screen.place}`;

        return `${place}: ${this.reason(cause)}`;
    }

    private reason(cause: unknown): string {
        if (cause instanceof ImageNotLoadedError) {
            return cause.photo === ''
                ? this.labels.text(MenuLabel.FailedPhoto)
                : this.labels.fill(MenuLabel.FailedPhotoOf, cause.photo);
        }

        return this.labels.text(
            cause instanceof ScreenCaptureError || navigator.onLine
                ? MenuLabel.FailedOther
                : MenuLabel.FailedOffline,
        );
    }

    private amount(count: number, isForTv: boolean): string {
        const [one, many] = isForTv
            ? [MenuLabel.ScreenOne, MenuLabel.ScreenMany]
            : [MenuLabel.PageOne, MenuLabel.PageMany];

        return `${count} ${this.labels.text(count === 1 ? one : many)}`;
    }
}
