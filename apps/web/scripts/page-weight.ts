export interface PageKind {
    readonly name: string;
    readonly routes: readonly string[];
}

export type WeightLimits = Readonly<Record<string, number>>;

export interface WeighedRoute {
    readonly kilobytes: number;
    readonly route: string;
}

const ROOM_TO_GROW = 1.04;

export function limitsFrom(
    kinds: readonly PageKind[],
    weighed: readonly WeighedRoute[],
): WeightLimits {
    return Object.fromEntries(
        kinds.map(({ name, routes }) => {
            const weights = weighed
                .filter(({ route }) => routes.includes(route))
                .map(({ kilobytes }) => kilobytes);
            return [name, Math.ceil(Math.max(0, ...weights) * ROOM_TO_GROW)];
        }),
    );
}

function weightProblem(
    name: string,
    limit: number | undefined,
    { kilobytes, route }: WeighedRoute,
): string | null {
    const weight = `${route} loads ${kilobytes.toFixed(1)} kB`;
    if (limit === undefined) {
        return `${weight}, and the kind "${name}" has no limit yet`;
    }
    return kilobytes > limit
        ? `${weight}, over the ${limit} kB of the kind "${name}"`
        : null;
}

export function weightProblems(
    kinds: readonly PageKind[],
    limits: WeightLimits,
    weighed: readonly WeighedRoute[],
): readonly string[] {
    const built = new Set(weighed.map(({ route }) => route));
    const ofRoutes = weighed.map((one) => {
        const kind = kinds.find(({ routes }) => routes.includes(one.route));
        return kind === undefined
            ? `${one.route} loads ${one.kilobytes.toFixed(1)} kB, and is of no kind`
            : weightProblem(kind.name, limits[kind.name], one);
    });
    const gone = kinds.flatMap(({ name, routes }) =>
        routes
            .filter((route) => !built.has(route))
            .map(
                (route) => `${route} of the kind "${name}" is not in the build`,
            ),
    );
    return [...ofRoutes.filter((problem) => problem !== null), ...gone];
}
