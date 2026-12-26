import { FileType } from '../format/file-type';
import { ScreenTheme } from '../format/screen-format';
import { type AskedPage, questionOf } from './design-page';

const FILES = '/menu-bestanden';
const START = 'menu';
const DARK_ENDING = '-donker';
const COUNTED_SCREEN = /^[1-9]\d?$/;

export interface MenuFile extends AskedPage {
    readonly type: FileType;
}

export interface NamedFile extends Pick<AskedPage, 'address' | 'theme'> {
    readonly screen: string | null;
    readonly type: FileType;
}

export interface KnownDesign {
    readonly address: string;
    readonly isPrinted: boolean;
    readonly screens: readonly string[] | null;
}

export interface FileWish {
    readonly name: string;
    readonly screens: readonly string[] | null;
    readonly theme: ScreenTheme | null;
}

function endingOf({ theme, type }: Pick<MenuFile, 'theme' | 'type'>): string {
    return `${theme === ScreenTheme.Dark ? DARK_ENDING : ''}.${type}`;
}

export function menuFileName({ address, screen, ...look }: NamedFile): string {
    const parts = [START, address, ...(screen === null ? [] : [screen])];
    return `${parts.join('-')}${endingOf(look)}`;
}

export function menuFileAddress(name: string, file: MenuFile): string {
    return `${FILES}/${encodeURIComponent(name)}?${questionOf(file)}`;
}

function wholeDesign(
    { name, screens: wished }: FileWish,
    { address, isPrinted, screens }: KnownDesign,
    look: Pick<MenuFile, 'theme' | 'type'>,
): MenuFile | null {
    if (
        !isPrinted ||
        look.type !== FileType.Pdf ||
        screens === null ||
        name !== menuFileName({ ...look, address, screen: null })
    ) {
        return null;
    }
    const asked = wished ?? screens;
    return asked.length > 0 && asked.every((key) => screens.includes(key))
        ? {
              ...look,
              address,
              screens: screens.filter((key) => asked.includes(key)),
          }
        : null;
}

function oneScreen(
    { name, screens: wished }: FileWish,
    { address, isPrinted, screens }: KnownDesign,
    look: Pick<MenuFile, 'theme' | 'type'>,
): MenuFile | null {
    const start = `${START}-${address}-`;
    const ending = endingOf(look);
    if (
        (look.type === FileType.Pdf && !isPrinted) ||
        !name.startsWith(start) ||
        !name.endsWith(ending)
    ) {
        return null;
    }
    const screen = name.slice(start.length, -ending.length);
    const isKnown =
        screens === null
            ? COUNTED_SCREEN.test(screen)
            : screens.includes(screen);
    const isWished =
        wished === null || (wished.length === 1 && wished[0] === screen);
    return isKnown && isWished
        ? { ...look, address, screens: [screen] }
        : null;
}

export function findMenuFile(
    wish: FileWish,
    designs: readonly KnownDesign[],
): MenuFile | null {
    const looks = Object.values(ScreenTheme)
        .filter((theme) => wish.theme === null || theme === wish.theme)
        .flatMap((theme) =>
            Object.values(FileType).map((type) => ({ theme, type })),
        );
    for (const design of designs) {
        for (const look of looks) {
            const found =
                wholeDesign(wish, design, look) ??
                oneScreen(wish, design, look);
            if (found !== null) {
                return found;
            }
        }
    }
    return null;
}
