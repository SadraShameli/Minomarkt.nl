import { MessageChannel } from '@minomarkt/shared/values/message-kinds';

export const Look = {
    Light: 'licht',
    Dark: 'donker',
} as const;

export type Look = (typeof Look)[keyof typeof Look];

export type Shown = {
    channel: string;
    subject: string;
    text: string;
    htmlAddress: string | null;
    buttons: readonly { text: string; address: string }[];
};

export type TemplateLink = {
    name: string;
    kind: string;
    address: string;
    channels: readonly string[];
};

export type TemplateFileView = {
    file: string;
    messages: readonly TemplateLink[];
    fault: string | null;
    note: string | null;
};

export type KeptLink = {
    address: string | null;
    file: string;
    subject: string;
    channel: string;
    receiver: string;
    keptAt: string;
};

export type Variant = {
    name: string;
    shown: readonly Shown[];
    fault: string | null;
};

const GSM_CHARACTERS = new Set(
    '@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ !"#¤%&\'()*+,-./0123456789:;<=>?'
        + '¡ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÑÜ§¿abcdefghijklmnopqrstuvwxyzäöñüà',
);
const GSM_DOUBLE_CHARACTERS = new Set('\f^{}\\[~]|€');

const CHANNEL_NAMES: Readonly<Record<string, string>> = {
    [MessageChannel.Email]: 'E-mail',
    [MessageChannel.Sms]: 'Sms',
    [MessageChannel.Telegram]: 'Telegram',
    [MessageChannel.Dashboard]: 'Dashboard',
};

const STYLE = `
:root { color-scheme: light dark; font: 16px/1.5 system-ui, sans-serif }
body { margin: 0 auto; max-width: 1280px; padding: 24px }
a { color: LinkText }
li { margin-block: 4px }
pre { border: 1px solid GrayText; padding: 16px; white-space: pre-wrap; overflow-wrap: anywhere }
iframe { background: Canvas; border: 1px solid GrayText; height: 760px; max-width: 100% }
.sides, .looks { align-items: start; display: grid; gap: 32px }
.sides { grid-template-columns: repeat(auto-fit, minmax(min(100%, 420px), 1fr)) }
.looks { grid-template-columns: minmax(0, 700px) 390px; overflow-x: auto }
.wide { width: 700px }
.phone { width: 390px }
.quiet { color: GrayText }
`;

const escape = (value: string) => Bun.escapeHTML(value);

export function smsLength(text: string): {
    characters: number;
    messages: number;
    isUnicode: boolean;
} {
    const letters = [...text];
    const isUnicode = letters.some(
        (letter) =>
            !GSM_CHARACTERS.has(letter) && !GSM_DOUBLE_CHARACTERS.has(letter),
    );
    const sizes = letters.map((letter) => {
        if (isUnicode) {
            return letter.length;
        }
        return GSM_DOUBLE_CHARACTERS.has(letter) ? 2 : 1;
    });
    const characters = sizes.reduce((sum, size) => sum + size, 0);
    const [single, part] = isUnicode ? [70, 67] : [160, 153];
    if (characters <= single) {
        return { characters, messages: 1, isUnicode };
    }
    let messages = 1;
    let used = 0;
    for (const size of sizes) {
        if (used + size > part) {
            messages += 1;
            used = 0;
        }
        used += size;
    }
    return { characters, messages, isUnicode };
}

export function mailInLook(html: string, look: Look): string {
    const matches = '(min-width:0)';
    const never = '(max-width:0)';
    const [dark, light] =
        look === Look.Dark ? [matches, never] : [never, matches];
    const base = '<base target="_blank">';
    const scheme = look === Look.Dark ? 'dark' : 'light';
    const shown = html
        .replaceAll(/\(\s*prefers-color-scheme\s*:\s*dark\s*\)/gi, dark)
        .replaceAll(/\(\s*prefers-color-scheme\s*:\s*light\s*\)/gi, light);
    const extra = `${base}<style>:root{color-scheme:${scheme}!important}</style>`;
    return /<head[\s>]/i.test(shown)
        ? shown.replace(/<head(?:\s[^>]*)?>/i, (head) => `${head}${extra}`)
        : `${extra}${shown}`;
}

function channelName(channel: string): string {
    return CHANNEL_NAMES[channel] ?? channel;
}

function wholePage(title: string, body: string): string {
    return `<!doctype html>
<html lang="nl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escape(title)}</title>
<style>${STYLE}</style>
</head>
<body>${body}</body>
</html>`;
}

function link(address: string, text: string): string {
    return `<a href="${escape(address)}">${escape(text)}</a>`;
}

function templateFile(view: TemplateFileView): string {
    const messages = view.messages
        .map(
            (message) =>
                `<li>${link(message.address, message.name)} <span class="quiet">${escape(message.kind)}, ${escape(message.channels.map(channelName).join(' en '))}</span></li>`,
        )
        .join('');
    const fault = view.fault
        ? `<p><strong>Niet alles in dit bestand kan worden gelezen.</strong></p><pre>${escape(view.fault)}</pre>`
        : '';
    const note = view.note ? `<p class="quiet">${escape(view.note)}</p>` : '';
    return `<section><h3>${escape(view.file)}</h3>${messages ? `<ul>${messages}</ul>` : ''}${note}${fault}</section>`;
}

function keptRow(kept: KeptLink): string {
    if (kept.address === null) {
        return `<li><strong>${escape(kept.file)}</strong> kan niet worden gelezen</li>`;
    }
    const moment = new Date(kept.keptAt).toLocaleString('nl-NL', {
        timeZone: 'Europe/Amsterdam',
    });
    return `<li>${link(kept.address, kept.subject)}<br><span class="quiet">${escape(channelName(kept.channel))} aan ${escape(kept.receiver)}, ${escape(moment)}</span></li>`;
}

export function listPage(
    templates: readonly TemplateFileView[],
    kept: readonly KeptLink[],
): string {
    const files = templates.length
        ? templates.map(templateFile).join('')
        : '<p>Er zijn nog geen berichten gemaakt.</p>';
    const messages = kept.length
        ? `<ul>${kept.map(keptRow).join('')}</ul>`
        : '<p>De winkel op deze computer heeft nog niets bewaard.</p>';
    return wholePage(
        'Alle berichten',
        `<h1>Alle berichten</h1>
<p>Er gaat hier niets de deur uit. Heb je een bestand veranderd? Start deze pagina dan opnieuw.</p>
<div class="sides">
<main><h2>Gemaakte berichten</h2>${files}</main>
<aside><h2>Bewaard in plaats van verstuurd</h2>${messages}</aside>
</div>`,
    );
}

function mailLook(address: string, look: Look): string {
    const source = `${address}&uiterlijk=${look}`;
    const frame = (width: string, name: string) =>
        `<div><p>${name}</p><iframe class="${width}" title="${name}, ${look}" sandbox="allow-popups allow-popups-to-escape-sandbox" src="${escape(source)}"></iframe></div>`;
    return `<h4>${look === Look.Dark ? 'Donker' : 'Licht'}</h4>
<p><a href="${escape(source)}" target="_blank">Open deze e-mail apart</a></p>
<div class="looks">${frame('wide', 'Breed')}${frame('phone', 'Telefoon')}</div>`;
}

export function shownMessage(shown: Shown): string {
    const parts = [`<h3>${escape(channelName(shown.channel))}</h3>`];
    if (shown.subject) {
        parts.push(`<p>Onderwerp: <strong>${escape(shown.subject)}</strong></p>`);
    }
    if (shown.htmlAddress) {
        const address = shown.htmlAddress;
        parts.push(...Object.values(Look).map((look) => mailLook(address, look)));
        parts.push('<h4>Gewone tekst</h4>');
    }
    if (shown.channel === MessageChannel.Sms) {
        const { characters, messages, isUnicode } = smsLength(shown.text);
        parts.push(
            `<p>${characters} tekens, ${messages} ${messages === 1 ? 'sms' : "sms'jes"}${isUnicode ? ', met bijzondere tekens' : ''}</p>`,
        );
    }
    parts.push(`<pre>${escape(shown.text)}</pre>`);
    if (shown.buttons.length) {
        parts.push(
            `<ul>${shown.buttons.map((button) => `<li>${/^https?:\/\//i.test(button.address) ? link(button.address, button.text) : `${escape(button.text)} <span class="quiet">${escape(button.address)}</span>`}</li>`).join('')}</ul>`,
        );
    }
    return parts.join('');
}

export function messagePage(
    title: string,
    about: string,
    variants: readonly Variant[],
): string {
    const body = variants.length
        ? variants
              .map(
                  (variant) =>
                      `<section><h2>${escape(variant.name)}</h2>${variant.fault ? `<p><strong>Dit voorbeeld kan niet worden getoond.</strong></p><pre>${escape(variant.fault)}</pre>` : ''}${variant.shown.map(shownMessage).join('')}</section>`,
              )
              .join('')
        : '<p>Dit bericht heeft nog geen voorbeeld.</p>';
    return wholePage(
        title,
        `<p><a href="/">Alle berichten</a></p><h1>${escape(title)}</h1><p class="quiet">${escape(about)}</p>${body}`,
    );
}
