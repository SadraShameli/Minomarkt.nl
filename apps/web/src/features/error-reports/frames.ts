import type { StackFrame } from '@sentry/nextjs';

export function withAbsoluteFilename(frame: StackFrame): StackFrame {
    return {
        ...frame,
        filename: frame.filename?.replace(/^\.\//, 'app:///'),
    };
}
