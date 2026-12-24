<?php

declare(strict_types=1);

namespace App\ThirdParty\Newsletter;

use App\Forms\FormEntryStore;
use App\Helpers\DatabaseLock;
use App\Helpers\DatabaseLockScope;

final readonly class SignupQueue
{
    private const int BATCH_SIZE = 50;

    public function __construct(
        private SignupStore $store = new SignupStore(),
        private ?NewsletterProviderInterface $provider = null,
        private ?\DateTimeImmutable $now = null,
        private FormEntryStore $entries = new FormEntryStore(),
    ) {
    }

    public function enqueue(SignupRequest $request): SignupJob
    {
        $this->store->install();

        return DatabaseLock::run(
            DatabaseLockScope::NewsletterContact,
            $request->contactHash(),
            fn (): SignupJob => $this->requested($request),
            static fn (): never => throw new SignupStorageUnavailable($request->entryId),
        );
    }

    public function status(int $entryId): ?SignupStatus
    {
        return $this->store->find($entryId)?->status;
    }

    public function process(int $entryId, bool $retry = false): ?SignupStatus
    {
        return DatabaseLock::run(
            DatabaseLockScope::NewsletterEntry,
            (string) $entryId,
            function () use ($entryId, $retry): ?SignupStatus {
                $job = $this->store->find($entryId);
                if ($job === null) {
                    return null;
                }
                $submission = $this->entries->find($entryId);
                if ($submission === null && $this->entries->isAwaitingImport($entryId)) {
                    return $this->awaitImport($job);
                }
                $request = $submission !== null ? SignupRequest::fromSubmission($submission) : null;
                if ($request === null || $job->status === SignupStatus::Cancelled) {
                    $this->store->save($job->cancelled());

                    return SignupStatus::Cancelled;
                }

                return DatabaseLock::run(
                    DatabaseLockScope::NewsletterContact,
                    $request->contactHash(),
                    fn (): ?SignupStatus => $this->deliver($entryId, $request, $retry),
                    static fn (): never => throw new SignupStorageUnavailable($entryId),
                );
            },
            static fn (): ?SignupStatus => null,
        );
    }

    public function confirm(NewsletterReference $reference): NewsletterConfirmationState
    {
        $submission = $this->entries->find($reference->id);
        $request = $submission !== null ? SignupRequest::fromSubmission($submission) : null;
        if ($request === null || !$reference->belongsTo($request->email)) {
            return NewsletterConfirmationState::Failed;
        }

        return DatabaseLock::run(
            DatabaseLockScope::NewsletterContact,
            $request->contactHash(),
            fn (): NewsletterConfirmationState => $this->finish($request),
            static fn (): never => throw new SignupStorageUnavailable($request->entryId),
        );
    }

    public function processDue(): SignupBatchResult
    {
        $processed = [];
        $failed = [];
        foreach ($this->store->dueIds($this->timestamp(), self::BATCH_SIZE) as $entryId) {
            try {
                $status = $this->process($entryId);
                if ($status !== null) {
                    $processed[$entryId] = $status;
                }
            } catch (\Throwable $error) {
                error_log(sprintf('[Mino Newsletter] Entry %d processing failed: %s.', $entryId, $error::class));
                $failed[] = $entryId;
            }
        }

        return new SignupBatchResult($processed, $failed);
    }

    public function cancelForEmail(string $email): int
    {
        $hash = SignupRequest::hashEmail($email);

        return DatabaseLock::run(
            DatabaseLockScope::NewsletterContact,
            $hash,
            fn (): int => $this->store->cancelContact($hash),
            static fn (): never => throw new SignupStorageUnavailable(),
        );
    }

    private function requested(SignupRequest $request): SignupJob
    {
        $job = $this->store->find($request->entryId);
        if ($job === null) {
            return $this->store->insert(SignupJob::pending($request, $this->timestamp()));
        }
        $renewed = $job->renewed($request, $this->timestamp());
        $this->store->save($renewed);

        return $renewed;
    }

    private function awaitImport(SignupJob $job): SignupStatus
    {
        if (!$job->due($this->timestamp())) {
            return $job->status;
        }
        error_log('[Mino Newsletter] Signups wait: run "wp mino form-entries import" first.');
        $waiting = $job->postponed($this->timestamp());
        $this->store->save($waiting);

        return $waiting->status;
    }

    private function finish(SignupRequest $request): NewsletterConfirmationState
    {
        $job = $this->store->find($request->entryId);
        if ($job === null || $job->status === SignupStatus::Cancelled) {
            return NewsletterConfirmationState::Failed;
        }
        if ($job->status === SignupStatus::Accepted) {
            return NewsletterConfirmationState::Done;
        }

        $provider = $this->provider ?? NewsletterProviderResolver::make();
        if ($provider === null || !(new NewsletterOptIn($provider))->complete(new NewsletterContact($request->email, ''))) {
            return NewsletterConfirmationState::Unavailable;
        }
        $this->store->save($job->accepted($job->destination));
        AccountSubscription::withEmail($request->email)?->activate();

        return NewsletterConfirmationState::Done;
    }

    private function deliver(int $entryId, SignupRequest $request, bool $retry): ?SignupStatus
    {
        $job = $this->store->find($entryId);
        if ($job === null || $job->status === SignupStatus::Cancelled) {
            return $job?->status;
        }
        if ($retry && $job->status === SignupStatus::Failed) {
            $job = $job->retry($this->timestamp());
        }
        if (!$job->due($this->timestamp())) {
            return $job->status;
        }
        if ($request->contactHash() !== $job->contactHash) {
            $this->store->save($job->cancelled());

            return SignupStatus::Cancelled;
        }

        $provider = $this->provider ?? NewsletterProviderResolver::make();
        $isFull = $provider !== null && (new NewsletterOptIn($provider))->isFull();
        if ($provider !== null && ($isFull || !$provider->isReadyToInvite())) {
            error_log($isFull
                ? '[Mino Newsletter] Signups wait: the daily total of confirmation mails is reached.'
                : '[Mino Newsletter] Signups wait: run "wp mino newsletter template" first.');
            $waiting = $job->postponed($this->timestamp());
            $this->store->save($waiting);

            return $waiting->status;
        }
        $destination = $provider?->destinationKey() ?? '';
        if ($job->attempts >= SignupJob::MAX_ATTEMPTS || ($job->destination !== '' && $destination !== '' && $job->destination !== $destination)) {
            $finished = $job->finished(new SubscriptionResult(SubscriptionDisposition::Rejected), $this->timestamp());
        } else {
            $job = $job->claimed($destination, $this->timestamp());
            $this->store->save($job);
            try {
                $result = $provider !== null
                    ? (new NewsletterOptIn($provider))->request(
                        new NewsletterContact($request->email, ''),
                        NewsletterReference::of(NewsletterReferenceKind::Entry, $entryId, $request->email),
                    )
                    : new SubscriptionResult(SubscriptionDisposition::Retryable);
            } catch (\Throwable $error) {
                error_log(sprintf('[Mino Newsletter] Entry %d provider exception: %s.', $entryId, $error::class));
                $result = new SubscriptionResult(SubscriptionDisposition::Retryable);
            }
            $finished = $job->finished($result, $this->timestamp());
        }
        $this->store->save($finished);
        if ($finished->status === SignupStatus::Failed) {
            error_log(sprintf('[Mino Newsletter] Entry %d requires review after %d attempt(s), HTTP %d.', $entryId, $finished->attempts, $finished->httpStatus ?? 0));
        }

        return $finished->status;
    }

    private function timestamp(): int
    {
        return $this->now?->getTimestamp() ?? time();
    }
}
