<?php

declare(strict_types=1);

namespace App\Forms;

use App\ThirdParty\Notifications\Emails\EmailBrand;
use App\ThirdParty\Notifications\Emails\Reading\MailLink;
use Timber\Timber;

final readonly class FormSubmissionMailer
{
    public function send(FormSubmission $submission): bool
    {
        $html = (string) Timber::compile('emails/staff-form-submission.twig', array_merge(EmailBrand::context(), [
            'heading' => $submission->headline(),
            'form_title' => $submission->title(),
            'review_note' => $submission->reviewNote(),
            'submitted_at' => (string) wp_date('j F Y · H:i', $submission->submittedAt->getTimestamp()),
            'source_url' => esc_url($submission->sourceUrl),
            'source_label' => MailLink::label($submission->sourceUrl),
            'phone' => $submission->phone,
            'phone_url' => 'tel:' . $submission->dialNumber(),
            'fields' => $submission->fieldsWithoutPhone(),
            'entry_url' => esc_url($submission->entryAdminUrl()),
        ]));

        $headers = ['Content-Type: text/html; charset=UTF-8'];
        if ($submission->replyTo !== null && is_email($submission->replyTo) !== false) {
            $headers[] = 'Reply-To: ' . $submission->replyTo;
        }

        return wp_mail((string) get_option('admin_email'), $submission->headline(), $html, $headers);
    }
}
