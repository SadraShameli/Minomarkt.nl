import type { ReactNode } from 'react';

import type { ScreenFormat } from '~/scripts/menu-book-tv/format';
import type { MenuDesign } from '~/scripts/menu-book-tv/menu';

export interface ScreenDraft {
    readonly key: string;
    readonly title: string;
    readonly content: ReactNode;
}

export class BoardScreen {
    readonly id: string;

    readonly stem: string;

    readonly title: string;

    readonly content: ReactNode;

    constructor(
        readonly design: MenuDesign,
        readonly format: ScreenFormat,
        { content, key, title }: ScreenDraft,
        readonly position: number,
        readonly total: number,
    ) {
        this.id = design.screenId(key);
        this.stem = design.fileStem(key);
        this.title = title;
        this.content = content;
    }

    get place(): string {
        return `${this.position}/${this.total}`;
    }

    get name(): string {
        const name = `${this.design.title} ${this.place}`;

        return this.title === '' ? name : `${name} · ${this.title}`;
    }
}
