import type { JobState as JobStateType } from '~/printing/protocol';

import { JobState } from '~/printing/protocol';

export class PrintJobPolicy {
    static terminal(state: JobStateType): boolean {
        return state === JobState.Submitted || state === JobState.Cancelled;
    }
    static attention(state: JobStateType): boolean {
        return state === JobState.Failed || state === JobState.Uncertain;
    }
    static releasable(state: JobStateType): boolean {
        return state === JobState.Held || PrintJobPolicy.attention(state);
    }
    static cancellable(state: JobStateType): boolean {
        return (
            state === JobState.Held ||
            state === JobState.Queued ||
            state === JobState.Failed
        );
    }
}
