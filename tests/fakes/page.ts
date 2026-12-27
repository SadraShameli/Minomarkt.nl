class Markup {
    constructor(readonly text: string) {}
}

export type { Markup };

type Part = Markup | readonly Markup[] | string | number | null;

function write(part: Part): string {
    if (part === null) {
        return '';
    }
    if (part instanceof Markup) {
        return part.text;
    }
    if (typeof part === 'string' || typeof part === 'number') {
        return Bun.escapeHTML(part);
    }
    return part.map(write).join('');
}

export function html(strings: TemplateStringsArray, ...parts: Part[]): Markup {
    return new Markup(
        strings.reduce(
            (text, next, index) =>
                text + write(parts[index - 1] ?? null) + next,
        ),
    );
}

export function showPage(
    title: string,
    warning: string,
    content: Markup,
    status = 200,
): Response {
    const page = html`<!doctype html>
        <html lang="nl">
            <head>
                <meta charset="utf-8" />
                <meta name="viewport" content="width=device-width" />
                <meta name="robots" content="noindex" />
                <title>${title}</title>
                <style>
                    :root {
                        color-scheme: light dark;
                        font: 1rem/1.5 system-ui;
                    }
                    body {
                        margin: 0 auto;
                        max-width: 60rem;
                        padding: 1rem;
                    }
                    .warning {
                        border: 0.25rem solid;
                        font-size: clamp(2rem, 8vw, 4rem);
                        font-weight: 800;
                        line-height: 1.1;
                        padding: 1rem;
                        text-align: center;
                    }
                    button,
                    input,
                    select {
                        font: inherit;
                        min-height: 2.75rem;
                        padding: 0 1rem;
                    }
                    form {
                        display: flex;
                        flex-wrap: wrap;
                        gap: 0.5rem;
                        margin: 0.5rem 0;
                    }
                    table {
                        border-collapse: collapse;
                        width: 100%;
                    }
                    td,
                    th {
                        border-bottom: 1px solid;
                        padding: 0.5rem;
                        text-align: left;
                        vertical-align: top;
                    }
                    pre {
                        overflow-x: auto;
                    }
                </style>
            </head>
            <body>
                <p class="warning">${warning}</p>
                <h1>${title}</h1>
                ${content}
            </body>
        </html>`;
    return new Response(page.text, {
        status,
        headers: { 'content-type': 'text/html; charset=utf-8' },
    });
}

export function goTo(address: string): Response {
    return new Response(null, { status: 303, headers: { location: address } });
}
