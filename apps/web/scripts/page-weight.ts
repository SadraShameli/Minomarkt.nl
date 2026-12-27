export interface PageKind {
    readonly limit: number | null;
    readonly name: string;
    readonly routes: readonly string[];
}

export interface WeighedRoute {
    readonly kilobytes: number;
    readonly route: string;
}

function weightProblem(
    { limit, name }: PageKind,
    { kilobytes, route }: WeighedRoute,
): string | null {
    const weight = `${route} loads ${kilobytes.toFixed(1)} kB`;
    if (limit === null) {
        return `${weight}, and the kind "${name}" has no limit yet`;
    }
    return kilobytes > limit
        ? `${weight}, over the ${limit} kB of the kind "${name}"`
        : null;
}

export function weightProblems(
    kinds: readonly PageKind[],
    weighed: readonly WeighedRoute[],
): readonly string[] {
    const built = new Set(weighed.map(({ route }) => route));
    const ofRoutes = weighed.map((one) => {
        const kind = kinds.find(({ routes }) => routes.includes(one.route));
        return kind === undefined
            ? `${one.route} loads ${one.kilobytes.toFixed(1)} kB, and is of no kind`
            : weightProblem(kind, one);
    });
    const gone = kinds.flatMap(({ name, routes }) =>
        routes
            .filter((route) => !built.has(route))
            .map((route) => `${route} of the kind "${name}" is not in the build`),
    );
    return [...ofRoutes.filter((problem) => problem !== null), ...gone];
}
