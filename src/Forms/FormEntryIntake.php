<?php

declare(strict_types=1);

namespace App\Forms;

use App\Core\RateLimit\FixedWindowLimiter;
use App\Core\RateLimit\RateLimitScope;
use App\Helpers\DatabaseLock;
use App\Helpers\DatabaseLockScope;

final readonly class FormEntryIntake
{
    private const string LIMIT_FORMAT = '[Mino Forms] form=%d not stored, limit %s reached';

    private const string EVERYBODY = 'all';

    private const string REPEAT_WINDOW = '-1 day';

    public function __construct(private FormEntryStore $store = new FormEntryStore())
    {
    }

    public function receive(FormSubmission $submission): FormEntryReceipt
    {
        $sender = $submission->senderKey();
        if ($sender === '') {
            return FormEntryReceipt::added($this->store->add($submission));
        }

        return DatabaseLock::run(
            DatabaseLockScope::FormSender,
            $submission->kind->value . '_' . $sender,
            fn (): FormEntryReceipt => $this->storeOnce($submission),
            static fn (): never => throw new FormEntryStorageUnavailable('busy'),
        );
    }

    private function storeOnce(FormSubmission $submission): FormEntryReceipt
    {
        $earlier = $this->earlier($submission);
        if ($earlier !== null) {
            return FormEntryReceipt::repeated($this->promoted($earlier, $submission));
        }
        if ($submission->kind === FormKind::Newsletter && $submission->isDoubtful() && FixedWindowLimiter::tooManyRequests(RateLimitScope::DoubtfulNewsletterEntry, self::EVERYBODY)) {
            error_log(sprintf(self::LIMIT_FORMAT, $submission->kind->value, RateLimitScope::DoubtfulNewsletterEntry->value));

            return FormEntryReceipt::dropped();
        }

        return FormEntryReceipt::added($this->store->add($submission));
    }

    private function earlier(FormSubmission $submission): ?FormSubmission
    {
        $matches = array_reverse(array_filter(
            $this->candidates($submission),
            static fn (FormSubmission $entry): bool => self::isRepeat($submission, $entry),
        ));

        return array_find($matches, static fn (FormSubmission $entry): bool => $entry->status === FormEntryStatus::Active) ?? array_first($matches);
    }

    /**
     * @return list<FormSubmission>
     */
    private function candidates(FormSubmission $submission): array
    {
        return $submission->replyTo !== null
            ? $this->store->forEmail($submission->replyTo)
            : $this->store->since($submission->kind, $submission->submittedAt->modify(self::REPEAT_WINDOW));
    }

    private static function isRepeat(FormSubmission $submission, FormSubmission $entry): bool
    {
        if ($entry->kind !== $submission->kind || $entry->senderKey() !== $submission->senderKey()) {
            return false;
        }
        if ($submission->status === FormEntryStatus::Active && !in_array($entry->status, [FormEntryStatus::Active, FormEntryStatus::Doubtful], true)) {
            return false;
        }

        return $submission->kind === FormKind::Newsletter
            || ($entry->submittedAt >= $submission->submittedAt->modify(self::REPEAT_WINDOW) && $entry->message() === $submission->message());
    }

    private function promoted(FormSubmission $entry, FormSubmission $submission): FormSubmission
    {
        if ($submission->status !== FormEntryStatus::Active || !$entry->isDoubtful()) {
            return $entry;
        }
        if (!$this->store->apply($entry->entryId, FormEntryOperation::Restore)) {
            throw new FormEntryStorageUnavailable('update');
        }

        return $this->store->find($entry->entryId) ?? throw new FormEntryStorageUnavailable('update');
    }
}
