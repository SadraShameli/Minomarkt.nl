export const insideFolders = {
    articles: '/~articles',
    board: '/~board',
    list: '/~list',
    order: '/~order',
    place: '/~place',
    visit: '/~visit',
} as const;

const ALL: readonly string[] = Object.values(insideFolders);

function folderOf(path: string): string {
    return `/${path.split('/', 2)[1] ?? ''}`;
}

export function isInsidePath(path: string): boolean {
    return ALL.includes(folderOf(path));
}

export function shownPath(path: string): string {
    if (!isInsidePath(path)) {
        return path;
    }
    const taken = folderOf(path) === insideFolders.list ? 3 : 2;
    return shownPath(`/${path.split('/').slice(taken).join('/')}`);
}
