const INDENT = /\n\s+/g;

export function scriptSource(script: (...given: never[]) => void): string {
    return `(${script.toString().replaceAll(INDENT, '\n')})`;
}
