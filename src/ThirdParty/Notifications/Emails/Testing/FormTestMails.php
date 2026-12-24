<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Emails\Testing;

use App\Forms\FormControl;
use App\Forms\FormEntryStatus;
use App\Forms\FormField;
use App\Forms\FormKind;
use App\Forms\FormReceiptMailer;
use App\Forms\FormSubmission;
use App\Forms\FormSubmissionMailer;

final readonly class FormTestMails implements TestMailSource
{
    public function __construct(private TestCustomer $customer)
    {
    }

    /**
     * @return list<TestMail>
     */
    public function mails(): array
    {
        $mails = [];
        foreach (FormKind::cases() as $kind) {
            if ($kind->definition()->receiptSubject() === null) {
                continue;
            }

            $slug = sanitize_title($kind->title());
            $submission = $this->submission($kind);
            $mails[] = new TestMail('formulier-' . $slug, sprintf('Formulier %s: bevestiging aan inzender', $kind->title()), static fn (): bool => new FormReceiptMailer()->send($submission));
            $doubtful = $this->submission($kind, FormEntryStatus::Doubtful);
            $mails[] = new TestMail('beheer-formulier-' . $slug, sprintf('Beheer: formulier %s', $kind->title()), static fn (): bool => new FormSubmissionMailer()->send($submission));
            $mails[] = new TestMail('beheer-te-controleren-' . $slug, sprintf('Beheer: formulier %s, te controleren', $kind->title()), static fn (): bool => new FormSubmissionMailer()->send($doubtful));
        }

        return $mails;
    }

    private function submission(FormKind $kind, FormEntryStatus $status = FormEntryStatus::Active): FormSubmission
    {
        $answers = [];
        foreach ($kind->definition()->fields() as $field) {
            $answers[$field->id] = $this->answer($field);
        }

        return new FormSubmission($kind, $answers, home_url('/'), current_datetime(), current_datetime(), status: $status);
    }

    private function answer(FormField $field): string
    {
        $billing = $this->customer->billing;

        return match ($field->control) {
            FormControl::Text => $this->customer->fullName(),
            FormControl::Email => $billing['email'],
            FormControl::Phone => $billing['phone'],
            FormControl::Date => current_datetime()->modify('+14 days')->format('Y-m-d'),
            FormControl::Time => '17:30',
            FormControl::Number => '40',
            FormControl::Select => (string) array_key_first($field->choices),
            FormControl::Textarea => __("Graag een mix van grillschotels en salades.\nVier gasten eten vegetarisch, de rest halal.", 'minomarkt'),
            FormControl::Consent => $field->answer('1'),
        };
    }
}
