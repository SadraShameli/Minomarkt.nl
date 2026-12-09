import type { MenuDesign } from '~/scripts/menu-book-tv/menu';

import { BoardMode } from './BoardMode';

export interface ScreenBoardOptions {
    eager: boolean;
    known: ReadonlySet<string>;
    onRegister: (id: string) => () => void;
    onToggle: (id: string) => void;
    selection: ReadonlySet<string>;
    view: string;
}

export class ScreenBoard {
    readonly view: string;

    readonly eager: boolean;

    readonly register: (id: string) => () => void;

    private readonly known: ReadonlySet<string>;

    private readonly onToggle: (id: string) => void;

    private readonly selection: ReadonlySet<string>;

    constructor(options: ScreenBoardOptions) {
        this.view = options.view;
        this.eager = options.eager;
        this.register = options.onRegister;
        this.known = options.known;
        this.onToggle = options.onToggle;
        this.selection = options.selection;
    }

    static showingAll(): ScreenBoard {
        return new ScreenBoard({
            eager: false,
            known: new Set(),
            onRegister: () => () => undefined,
            onToggle: () => undefined,
            selection: new Set(),
            view: BoardMode.All,
        });
    }

    get selectedCount(): number {
        return Array.from(this.selection).filter((id) => this.known.has(id))
            .length;
    }

    showsDesign(design: MenuDesign): boolean {
        if (this.view === BoardMode.All) {
            return true;
        }
        if (this.view === BoardMode.Selection) {
            return Array.from(this.selection).some((id) =>
                design.ownsScreen(id),
            );
        }
        return this.view === design.key;
    }

    isVisible(design: MenuDesign, id: string): boolean {
        if (this.view === BoardMode.All) {
            return true;
        }
        if (this.view === BoardMode.Selection) {
            return this.selection.has(id);
        }
        return this.view === design.key;
    }

    isSelected(id: string): boolean {
        return this.selection.has(id);
    }

    toggle(id: string): void {
        this.onToggle(id);
    }
}
