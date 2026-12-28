export function readPairingKey(): string | null {
    return process.env.MINO_PRINT_KEY ?? null;
}

export function readBrowserVariables(): Record<string, string | undefined> {
    const {
        HOME,
        LOCALAPPDATA,
        PATH,
        SYSTEMROOT,
        TEMP,
        TMPDIR,
        USERPROFILE,
        WINDIR,
    } = process.env;
    return {
        HOME,
        LOCALAPPDATA,
        PATH,
        SYSTEMROOT,
        TEMP,
        TMPDIR,
        USERPROFILE,
        WINDIR,
    };
}

export function readWindowsFolders(home: string) {
    const {
        LOCALAPPDATA,
        PROGRAMFILES,
        'PROGRAMFILES(X86)': smallPrograms,
    } = process.env;
    return {
        ofPerson: LOCALAPPDATA ?? home,
        programs: PROGRAMFILES ?? String.raw`C:\Program Files`,
        smallPrograms: smallPrograms ?? String.raw`C:\Program Files (x86)`,
        stored: LOCALAPPDATA ?? null,
    };
}
