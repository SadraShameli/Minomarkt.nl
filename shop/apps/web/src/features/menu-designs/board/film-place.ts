import type { ScreenFormat } from '../format/screen-format';

export interface ViewSize {
    readonly height: number;
    readonly width: number;
}

export interface FilmPlace {
    readonly scale: number;
    readonly x: number;
    readonly y: number;
}

interface FilmPage extends ViewSize {
    readonly left: number;
    readonly top: number;
}

export interface Film {
    readonly height: number;
    readonly pages: readonly FilmPage[];
    readonly view: ViewSize;
    readonly width: number;
}

interface Range {
    readonly highest: number;
    readonly lowest: number;
}

interface Point {
    readonly x: number;
    readonly y: number;
}

export const LARGEST_ZOOM = 4;
export const ZOOM_STEP = 0.5;
export const FILM_GAP = 28;

const NEARLY_FITTING = 0.08;
const SWIPE_FROM = 40;

function between(value: number, lowest: number, highest: number): number {
    return Math.min(highest, Math.max(lowest, value));
}

export function layFilm(
    formats: readonly Pick<ScreenFormat, 'heightPx' | 'widthPx'>[],
    view: ViewSize,
): Film {
    const sizes = formats.map(({ heightPx, widthPx }) => {
        const width = Math.floor(
            Math.min((view.height * widthPx) / heightPx, view.width),
        );

        return { height: (width * heightPx) / widthPx, width };
    });
    const height = Math.max(0, ...sizes.map((size) => size.height));
    const besideOf = (width = view.width): number => (view.width - width) / 2;
    let left = besideOf(sizes[0]?.width);
    const pages = sizes.map((size) => {
        const page = { ...size, left, top: (height - size.height) / 2 };
        left += size.width + FILM_GAP;

        return page;
    });

    return {
        height,
        pages,
        view,
        width: left - FILM_GAP + besideOf(sizes.at(-1)?.width),
    };
}

function rangeAcross({ pages, view }: Film, scale: number): Range {
    const [first] = pages;
    const last = pages.at(-1);
    if (!first || !last) {
        return { highest: 0, lowest: 0 };
    }
    const besideOf = ({ width }: FilmPage): number =>
        Math.max(0, (view.width - width * scale) / 2);

    return {
        highest: besideOf(first) - first.left * scale,
        lowest:
            view.width - besideOf(last) - (last.left + last.width) * scale,
    };
}

function rangeDown({ height, view }: Film, scale: number): Range {
    const room = view.height - height * scale;

    return room >= 0
        ? { highest: room / 2, lowest: room / 2 }
        : { highest: 0, lowest: room };
}

export function limitsOf(film: Film, scale: number) {
    const across = rangeAcross(film, scale);
    const down = rangeDown(film, scale);
    const lowestAt = (lowest: number, size: number): number =>
        (lowest - size * (1 - scale)) / scale;

    return {
        maxPositionX: across.highest / scale,
        maxPositionY: down.highest / scale,
        minPositionX: lowestAt(across.lowest, film.view.width),
        minPositionY: lowestAt(down.lowest, film.view.height),
    };
}

export function insideFilm(
    film: Film,
    { scale, x, y }: FilmPlace,
): FilmPlace {
    const across = rangeAcross(film, scale);
    const down = rangeDown(film, scale);

    return {
        scale,
        x: between(x, across.lowest, across.highest),
        y: between(y, down.lowest, down.highest),
    };
}

export function placeOfPage(
    film: Film,
    index: number,
    scale: number,
): FilmPlace {
    const page = film.pages[index];
    if (!page) {
        return insideFilm(film, { scale, x: 0, y: 0 });
    }
    const beside = Math.max(0, (film.view.width - page.width * scale) / 2);

    return insideFilm(film, { scale, x: beside - page.left * scale, y: 0 });
}

export function nearestPage(film: Film, { scale, x }: FilmPlace): number {
    const middle = (film.view.width / 2 - x) / scale;
    const distances = film.pages.map(({ left, width }) =>
        Math.abs(left + width / 2 - middle),
    );

    return Math.max(0, distances.indexOf(Math.min(...distances)));
}

function pageAfterSwipe(
    film: Film,
    place: FilmPlace,
    from: number,
): number {
    const nearest = nearestPage(film, place);
    const moved = place.x - placeOfPage(film, from, place.scale).x;
    if (nearest !== from || Math.abs(moved) < SWIPE_FROM) {
        return nearest;
    }

    return between(from - Math.sign(moved), 0, film.pages.length - 1);
}

export function pageToRest(
    film: Film,
    place: FilmPlace,
    {
        from,
        scale,
        wasEnlarged,
    }: {
        readonly from: number;
        readonly scale: number;
        readonly wasEnlarged: boolean;
    },
): number {
    if (scale > 1) {
        return nearestPage(film, place);
    }

    return wasEnlarged ? from : pageAfterSwipe(film, place, from);
}

export function allowedZoom(wanted: number): number {
    return Math.abs(wanted - 1) < NEARLY_FITTING
        ? 1
        : between(wanted, 1, LARGEST_ZOOM);
}

export function zoomedAt(
    film: Film,
    from: FilmPlace,
    {
        index,
        point,
        scale,
    }: {
        readonly index: number;
        readonly point: Point;
        readonly scale: number;
    },
): FilmPlace {
    const page = film.pages[index];
    if (!page || scale === 1) {
        return placeOfPage(film, index, scale);
    }
    const spotX = between(
        (point.x - from.x) / from.scale,
        page.left,
        page.left + page.width,
    );
    const spotY = between(
        (point.y - from.y) / from.scale,
        page.top,
        page.top + page.height,
    );

    return insideFilm(film, {
        scale,
        x: point.x - spotX * scale,
        y: point.y - spotY * scale,
    });
}
