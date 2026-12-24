enum CodeSelector {
    Code = '[data-mino-code]',
    Value = '[data-mino-code-value]',
    Copy = '[data-mino-code-copy]',
    Status = '[data-mino-code-status]',
}

const LABEL_DURATION = 2500;

async function copyText(text: string): Promise<boolean> {
    try {
        await navigator.clipboard.writeText(text);

        return true;
    } catch {
        return false;
    }
}

function initCode(code: HTMLElement): void {
    const value = code.querySelector<HTMLElement>(CodeSelector.Value);
    const button = code.querySelector<HTMLButtonElement>(CodeSelector.Copy);
    const status = code.querySelector<HTMLElement>(CodeSelector.Status);
    if (!value || !button || !status) {
        return;
    }

    const { minoCodeCopied, minoCodeCopy, minoCodeSelected } = button.dataset;
    const label = button.textContent;
    let timer = 0;
    button.addEventListener('click', () => {
        void copyText(minoCodeCopy ?? '').then((isCopied) => {
            if (!isCopied) {
                window.getSelection()?.selectAllChildren(value);
            }

            const result = (isCopied ? minoCodeCopied : minoCodeSelected) ?? '';
            button.textContent = result;
            status.textContent = result;
            window.clearTimeout(timer);
            timer = window.setTimeout(() => {
                button.textContent = label;
                status.textContent = '';
            }, LABEL_DURATION);
        });
    });
}

export function initCodeCopy(root: HTMLElement): void {
    root.querySelectorAll<HTMLElement>(CodeSelector.Code).forEach(initCode);
}
