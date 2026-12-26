import { Prompt } from '@medusajs/ui';
import { createRoot } from 'react-dom/client';

export interface QuestionToAsk {
    readonly cancelText: string;
    readonly confirmText: string;
    readonly lines: readonly string[];
    readonly title: string;
}

export function askQuestion({
    cancelText,
    confirmText,
    lines,
    title,
}: QuestionToAsk): Promise<boolean> {
    const root = createRoot(document.createElement('div'));
    return new Promise<boolean>((resolve) => {
        root.render(
            <Prompt
                onOpenChange={(isOpen) => {
                    if (!isOpen) {
                        resolve(false);
                    }
                }}
                open
                variant="confirmation"
            >
                <Prompt.Content>
                    <Prompt.Header>
                        <Prompt.Title>{title}</Prompt.Title>
                        <Prompt.Description className="max-h-[50vh] overflow-y-auto whitespace-pre-line">
                            {lines.join('\n')}
                        </Prompt.Description>
                    </Prompt.Header>
                    <Prompt.Footer>
                        <Prompt.Cancel>{cancelText}</Prompt.Cancel>
                        <Prompt.Action onClick={() => resolve(true)}>
                            {confirmText}
                        </Prompt.Action>
                    </Prompt.Footer>
                </Prompt.Content>
            </Prompt>,
        );
    }).finally(() => {
        root.unmount();
        document.body.style.pointerEvents = 'auto';
    });
}
