<?php

declare(strict_types=1);

namespace App\Forms;

use App\Customer\MarketingChannel;
use App\Forms\Admin\FormEntriesPage;
use App\ThirdParty\Notifications\Sms\PhoneNumber;

final readonly class FormSubmission
{
    /** @var list<FormSubmissionField> */
    public array $fields;

    public ?string $replyTo;

    public ?string $phone;

    /**
     * @param array<int, string> $answers
     */
    public function __construct(
        public FormKind $kind,
        public array $answers,
        public string $sourceUrl,
        public \DateTimeImmutable $submittedAt,
        public \DateTimeImmutable $updatedAt,
        public int $entryId = 0,
        public FormEntryStatus $status = FormEntryStatus::Active,
        public bool $isRead = false,
        public FormEntryWorkflow $workflow = new FormEntryWorkflow(),
    ) {
        $fields = [];
        foreach ($kind->storedFields() as $field) {
            $answer = $answers[$field->id] ?? '';
            if ($answer !== '') {
                $fields[] = new FormSubmissionField($field, $field->control->shown($answer));
            }
        }
        $this->fields = $fields;
        $this->replyTo = $this->first(FormControl::Email);
        $this->phone = $this->first(FormControl::Phone);
    }

    /**
     * @param array<string, mixed> $row
     */
    public static function fromRow(array $row): self
    {
        $answers = json_decode((string) $row['answers'], true, flags: JSON_THROW_ON_ERROR);

        return new self(
            kind: FormKind::from((int) $row['form_id']),
            answers: array_map(strval(...), is_array($answers) ? $answers : []),
            sourceUrl: (string) $row['source_url'],
            submittedAt: self::moment((string) $row['submitted_at']),
            updatedAt: self::moment((string) $row['updated_at']),
            entryId: (int) $row['id'],
            status: FormEntryStatus::from((string) $row['status']),
            isRead: (int) $row['is_read'] === 1,
            workflow: new FormEntryWorkflow((int) $row['is_handled'] === 1, (string) $row['assignee'] ?: null, (string) $row['revision']),
        );
    }

    public function title(): string
    {
        return $this->kind->title();
    }

    public function isDoubtful(): bool
    {
        return $this->status === FormEntryStatus::Doubtful;
    }

    public function headline(): string
    {
        return $this->isDoubtful()
            ? sprintf('%s: %s', $this->status->label(), $this->title())
            : sprintf(__('Nieuw formulier: %s', 'minomarkt'), $this->title());
    }

    public function reviewNote(): string
    {
        return $this->isDoubtful()
            ? implode(' ', [
                __('We konden niet automatisch controleren of deze inzending echt is.', 'minomarkt'),
                ...($this->kind->definition()->receiptSubject() !== null ? [__('De afzender kreeg geen bevestiging per e-mail.', 'minomarkt')] : []),
                __('Is de inzending echt? Kies dan Terug naar inbox. Anders kies je Spam.', 'minomarkt'),
            ])
            : '';
    }

    public function sender(): string
    {
        return $this->first(FormControl::Text) ?? $this->replyTo ?? $this->phone ?? '';
    }

    public function senderKey(): string
    {
        return $this->replyTo !== null ? MarketingChannel::Email->normalise($this->replyTo) : $this->dialNumber();
    }

    public function dialNumber(): string
    {
        $phone = $this->phone ?? '';

        return PhoneNumber::fromInput($phone)?->e164() ?? $phone;
    }

    /**
     * @return list<FormSubmissionField>
     */
    public function fieldsWithoutPhone(): array
    {
        return array_values(array_filter($this->fields, static fn (FormSubmissionField $answer): bool => $answer->field->control !== FormControl::Phone));
    }

    /**
     * @return array<int, string>
     */
    public function message(): array
    {
        $message = [];
        foreach ($this->fields as $answer) {
            if (!in_array($answer->field->control, [FormControl::Email, FormControl::Phone], true)) {
                $message[$answer->field->id] = $answer->value;
            }
        }

        return $message;
    }

    public function first(FormControl $control): ?string
    {
        return array_find($this->fields, static fn (FormSubmissionField $answer): bool => $answer->field->control === $control)?->value;
    }

    public function entryAdminUrl(): string
    {
        return FormEntriesPage::entryUrl($this->entryId);
    }

    public function version(): string
    {
        $parts = [$this->entryId, $this->kind->value, $this->status->value, (int) $this->isRead, $this->updatedAt->getTimestamp(), $this->workflow->revision];

        return substr(hash('sha256', implode('|', $parts)), 0, 12);
    }

    private static function moment(string $utc): \DateTimeImmutable
    {
        return new \DateTimeImmutable($utc, new \DateTimeZone('UTC'))->setTimezone(wp_timezone());
    }
}
