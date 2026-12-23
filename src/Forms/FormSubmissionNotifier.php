<?php

declare(strict_types=1);

namespace App\Forms;

use App\Core\Config\OptionsRepository;
use App\ThirdParty\Notifications\Chat\ChatTopic;
use App\ThirdParty\Notifications\Chat\StaffAlerts;

final readonly class FormSubmissionNotifier
{
    private const string LOG_FORMAT = '[Mino %s] form=%d entry=%d error=%s';

    public function __construct(
        private FormReceiptMailer $receipt = new FormReceiptMailer(),
        private FormSubmissionMailer $mailer = new FormSubmissionMailer(),
        private FormSubmissionScreen $screen = new FormSubmissionScreen(),
    ) {
    }

    public function notify(FormSubmission $submission): void
    {
        if ($submission->kind->definition()->receiptSubject() !== null) {
            $this->attempt($submission, FormReceiptMailer::class, fn (): bool => $this->receipt->send($submission));
        }
        if ($submission->kind !== FormKind::Newsletter) {
            $this->attempt($submission, FormSubmissionMailer::class, fn (): bool => $this->mailer->send($submission));
        }
        if (OptionsRepository::instance()->formEntries()->includes($submission->kind)) {
            $this->attempt($submission, StaffAlerts::class, fn (): bool => StaffAlerts::broadcast($this->screen->build($submission), ChatTopic::Forms));
        }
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
