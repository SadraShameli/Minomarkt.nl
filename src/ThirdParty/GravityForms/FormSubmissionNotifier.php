<?php

declare(strict_types=1);

namespace App\ThirdParty\GravityForms;

use App\Core\Config\OptionsRepository;
use App\ThirdParty\Notifications\Chat\ChatTopic;
use App\ThirdParty\Notifications\Chat\StaffAlerts;

final readonly class FormSubmissionNotifier
{
    private const LOG_FORMAT = '[Mino %s] form=%d entry=%d error=%s';

    private const NOTE_AUTHOR = 'Minomarkt';

    public function __construct(
        private FormSubmissionMailer $mailer = new FormSubmissionMailer(),
        private FormSubmissionScreen $screen = new FormSubmissionScreen(),
    ) {
    }

    /**
     * @param array<int|string, mixed> $entry
     * @param array<string, mixed> $form
     */
    public function onAfterSubmission(array $entry, array $form): void
    {
        $formId = (int) rgar($form, 'id');
        $entryId = (int) rgar($entry, 'id');

        try {
            if ((string) rgar($entry, 'status') !== FormEntryStatus::Active->value) {
                return;
            }

            $submission = FormSubmission::fromEntry($entry, $form);
            $options = OptionsRepository::instance();
            if ($formId !== $options->footer()->newsletterFormId()) {
                $this->sendMail($submission);
            }
            if ($options->formEntries()->includes($formId)) {
                $this->sendChat($submission);
            }
        } catch (\Throwable $e) {
            $this->reportFailure($formId, $entryId, $e::class, __('De meldingen over deze inzending zijn niet (volledig) verstuurd.', 'minomarkt'));
        }
    }

    private function sendMail(FormSubmission $submission): void
    {
        try {
            if ($this->mailer->send($submission)) {
                return;
            }

            $error = FormSubmissionMailer::class;
        } catch (\Throwable $e) {
            $error = $e::class;
        }

        $this->reportFailure(
            $submission->formId,
            $submission->entryId,
            $error,
            __('De e-mail over deze inzending naar het beheerdersadres is niet verstuurd.', 'minomarkt'),
        );
    }

    private function sendChat(FormSubmission $submission): void
    {
        try {
            if (StaffAlerts::broadcast($this->screen->build($submission), ChatTopic::Forms)) {
                return;
            }

            $error = StaffAlerts::class;
            $note = __('Het chatbericht over deze inzending is in geen enkele chat aangekomen.', 'minomarkt');
        } catch (\Throwable $e) {
            $error = $e::class;
            $note = __('Het chatbericht over deze inzending is niet verstuurd.', 'minomarkt');
        }

        $this->reportFailure($submission->formId, $submission->entryId, $error, $note);
    }

    private function reportFailure(int $formId, int $entryId, string $error, string $note): void
    {
        error_log(sprintf(self::LOG_FORMAT, ChatTopic::Forms->value, $formId, $entryId, $error));

        try {
            \GFAPI::add_note($entryId, 0, self::NOTE_AUTHOR, $note);
        } catch (\Throwable $e) {
            error_log(sprintf(self::LOG_FORMAT, ChatTopic::Forms->value, $formId, $entryId, $e::class));
        }
    }
}
