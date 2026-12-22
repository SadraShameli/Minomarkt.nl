export interface DishDrawing {
    name: string;
    url: string;
}

function isDishDrawing(value: unknown): value is DishDrawing {
    return (
        typeof value === 'object' &&
        value !== null &&
        'name' in value &&
        typeof value.name === 'string' &&
        'url' in value &&
        typeof value.url === 'string'
    );
}

export function readDrawings(json: string): readonly DishDrawing[] {
    const parsed: unknown = JSON.parse(json);

    return Array.isArray(parsed) ? parsed.filter(isDishDrawing) : [];
}

export async function loadDrawing(url: string): Promise<SVGElement> {
    const response = await fetch(url);
    if (!response.ok) {
        throw new Error(`Drawing ${url} answered ${String(response.status)}`);
    }

    const parsed = new DOMParser().parseFromString(
        await response.text(),
        'image/svg+xml',
    ).documentElement;
    if (!(parsed instanceof SVGElement)) {
        throw new Error(`Drawing ${url} is not an SVG`);
    }

    return document.importNode(parsed, true);
}
