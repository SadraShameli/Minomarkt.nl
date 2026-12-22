<?php

declare(strict_types=1);

namespace App\ThirdParty\GravityForms;

use App\ThirdParty\Notifications\Emails\EmailBrand;
use App\ThirdParty\Notifications\Emails\Reading\MailLink;
use Timber\Timber;

final readonly class FormSubmissionMailer
{
    public function send(FormSubmission $submission): bool
    {
        $subject = sprintf(__('Nieuw formulier: %s', 'minomarkt'), $submission->formTitle);

        $html = (string) Timber::compile('emails/staff-form-submission.twig', array_merge(EmailBrand::context(), [
            'heading' => sprintf(__('Nieuw formulier: %s', 'minomarkt'), $submission->formTitle),
            'form_title' => $submission->formTitle,
            'submitted_at' => (string) wp_date('j F Y · H:i', $submission->submittedAt->getTimestamp()),
            'source_url' => esc_url($submission->sourceUrl),
            'source_label' => MailLink::label($submission->sourceUrl),
            'fields' => $submission->fields,
            'entry_url' => esc_url($submission->entryAdminUrl()),
        ]));

        $headers = ['Content-Type: text/html; charset=UTF-8'];
        if ($submission->replyTo !== null && is_email($submission->replyTo) !== false) {
            $headers[] = 'Reply-To: ' . $submission->replyTo;
        }

        return wp_mail((string) get_option('admin_email'), $subject, $html, $headers);
    }
}
