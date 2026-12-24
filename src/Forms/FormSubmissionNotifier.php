<?php

declare(strict_types=1);

namespace App\Forms;

use App\Core\Config\OptionsRepository;
use App\Core\RateLimit\FixedWindowLimiter;
use App\Core\RateLimit\RateLimitScope;
use App\ThirdParty\Notifications\Chat\ChatTopic;
use App\ThirdParty\Notifications\Chat\StaffAlerts;

final readonly class FormSubmissionNotifier
{
    private const string LOG_FORMAT = '[Mino %s] form=%d entry=%d error=%s';

    private const string LIMIT_FORMAT = '[Mino %s] form=%d entry=%d not mailed, limit %s reached';

    private const string EVERY_FORM = 'all';

    public function __construct(
        private FormReceiptMailer $receipt = new FormReceiptMailer(),
        private FormSubmissionMailer $mailer = new FormSubmissionMailer(),
        private FormSubmissionScreen $screen = new FormSubmissionScreen(),
    ) {
    }

    public function notify(FormSubmission $submission): void
    {
        if ($this->isForMailbox($submission) && $this->mayMail($submission)) {
            $this->attempt($submission, FormSubmissionMailer::class, fn (): bool => $this->mailer->send($submission));
        }
        if ($submission->kind->definition()->receiptSubject() !== null && $this->mayMailSender($submission)) {
            $this->attempt($submission, FormReceiptMailer::class, fn (): bool => $this->receipt->send($submission));
        }
        if (OptionsRepository::instance()->formEntries()->includes($submission->kind)) {
            $this->attempt($submission, StaffAlerts::class, fn (): bool => StaffAlerts::broadcast($this->screen->build($submission), ChatTopic::Forms));
        }
    }

    private function isForMailbox(FormSubmission $submission): bool
    {
        return $submission->isDoubtful()
            ? $this->isWithin($submission, RateLimitScope::DoubtfulFormMail, self::EVERY_FORM)
            : $submission->kind !== FormKind::Newsletter;
    }

    private function mayMailSender(FormSubmission $submission): bool
    {
        return !$submission->isDoubtful()
            && $submission->replyTo !== null
            && $this->isWithin($submission, RateLimitScope::FormReceipt, strtolower($submission->replyTo))
            && $this->mayMail($submission);
    }

    private function mayMail(FormSubmission $submission): bool
    {
        return $this->isWithin($submission, RateLimitScope::FormMailTotal, self::EVERY_FORM);
    }

    private function isWithin(FormSubmission $submission, RateLimitScope $scope, string $subject): bool
    {
        if (!FixedWindowLimiter::tooManyRequests($scope, $subject)) {
            return true;
        }
        error_log(sprintf(self::LIMIT_FORMAT, ChatTopic::Forms->value, $submission->kind->value, $submission->entryId, $scope->value));

        return false;
    }

    /**
     * @param class-string $sender
     * @param \Closure(): bool $send
     */
    private function attempt(FormSubmission $submission, string $sender, \Closure $send): void
    {
        try {
            $error = $send() ? null : $sender;
        } catch (\Throwable $exception) {
            $error = $exception::class;
        }

        if ($error !== null) {
            error_log(sprintf(self::LOG_FORMAT, ChatTopic::Forms->value, $submission->kind->value, $submission->entryId, $error));
        }
    }
}
