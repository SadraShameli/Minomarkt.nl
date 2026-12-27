export function addedText(name: string, pieces: number): string {
    const ordered = pieces > 1 ? `${pieces}× ${name}` : name;
    return `${ordered} toegevoegd aan winkelmandje`;
}
