<?php

declare(strict_types=1);

namespace App\ThirdParty\Newsletter;

final readonly class SignupJob
{
    public const int MAX_ATTEMPTS = 6;

    private const int RETRY_SECONDS = 60;

    private const int MAX_BACKOFF_SECONDS = 3600;

    private const int PROCESSING_SECONDS = 120;

    private const int POSTPONED_SECONDS = 600;

    public function __construct(
        public int $entryId,
        public int $formId,
        public int $emailFieldId,
        public string $contactHash,
        public string $destination,
        public SignupStatus $status,
        public int $attempts,
        public int $nextAttemptAt,
        public int $requestedAt,
        public ?int $httpStatus = null,
    ) {
    }

    public static function pending(SignupRequest $request, int $now): self
    {
        return new self(entryId: $request->entryId, formId: $request->formId, emailFieldId: $request->emailFieldId, contactHash: $request->contactHash(), destination: '', status: SignupStatus::Pending, attempts: 0, nextAttemptAt: $now, requestedAt: $now);
    }

    public function due(int $now): bool
    {
        return in_array($this->status, [SignupStatus::Pending, SignupStatus::Processing], true) && $this->nextAttemptAt <= $now;
    }

    public function claimed(string $destination, int $now): self
    {
        return $this->transition(SignupStatus::Processing, $now + self::PROCESSING_SECONDS, $this->attempts + 1, null, $destination);
    }

    public function finished(SubscriptionResult $result, int $now): self
    {
        if ($result->isAccepted()) {
            return $this->transition(SignupStatus::Accepted, 0, $this->attempts, $result->httpStatus, $this->destination);
        }
        if ($result->disposition === SubscriptionDisposition::Invited) {
            return $this->transition(SignupStatus::Confirming, 0, $this->attempts, $result->httpStatus, $this->destination);
        }
        if ($result->disposition === SubscriptionDisposition::Busy) {
            return $this->transition(SignupStatus::Pending, $now + self::POSTPONED_SECONDS, max(0, $this->attempts - 1), null, $this->destination);
        }
        if ($result->disposition === SubscriptionDisposition::Rejected || $this->attempts >= self::MAX_ATTEMPTS) {
            return $this->transition(SignupStatus::Failed, 0, $this->attempts, $result->httpStatus, $this->destination);
        }

        $backoff = min(self::MAX_BACKOFF_SECONDS, self::RETRY_SECONDS * (1 << min(self::MAX_ATTEMPTS, max(0, $this->attempts - 1))));
        $delay = max($backoff, min(PHP_INT_MAX - $now, $result->retryAfterSeconds ?? 0));

        return $this->transition(SignupStatus::Pending, $now + $delay, $this->attempts, $result->httpStatus, $this->destination);
    }

    public function postponed(int $now): self
    {
        return $this->transition(SignupStatus::Pending, $now + self::POSTPONED_SECONDS, $this->attempts, $this->httpStatus, $this->destination);
    }

    public function cancelled(): self
    {
        return $this->transition(SignupStatus::Cancelled, 0, $this->attempts, $this->httpStatus, $this->destination);
    }

    public function accepted(string $destination): self
    {
        return $this->transition(SignupStatus::Accepted, 0, $this->attempts, null, $destination);
    }

    public function retry(int $now): self
    {
        return $this->transition(SignupStatus::Pending, $now, 0, null, '');
    }

    public function renewed(SignupRequest $request, int $now): self
    {
        return new self(entryId: $this->entryId, formId: $this->formId, emailFieldId: $this->emailFieldId, contactHash: $request->contactHash(), destination: '', status: SignupStatus::Pending, attempts: 0, nextAttemptAt: $now, requestedAt: $this->requestedAt);
    }

    private function transition(SignupStatus $status, int $nextAt, int $attempts, ?int $httpStatus, string $destination): self
    {
        return new self(entryId: $this->entryId, formId: $this->formId, emailFieldId: $this->emailFieldId, contactHash: $status === SignupStatus::Cancelled ? '' : $this->contactHash, destination: $destination, status: $status, attempts: $attempts, nextAttemptAt: $nextAt, requestedAt: $this->requestedAt, httpStatus: $httpStatus);
    }
}
