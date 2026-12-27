import type { StackFrame } from '@sentry/nextjs';

export function withAbsoluteFilename(frame: StackFrame): StackFrame {
    const { filename } = frame;
    return filename === undefined
        ? frame
        : { ...frame, filename: filename.replace(/^\.\//, 'app:///') };
}
