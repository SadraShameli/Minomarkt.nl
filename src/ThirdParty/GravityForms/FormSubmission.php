<?php

declare(strict_types=1);

namespace App\ThirdParty\GravityForms;

final readonly class FormSubmission
{
    /**
     * @param list<FormSubmissionField> $fields
     */
    public function __construct(
        public int $formId,
        public string $formTitle,
        public int $entryId,
        public \DateTimeImmutable $submittedAt,
        public string $sourceUrl,
        public array $fields,
        public ?string $replyTo,
        public FormEntryStatus $status,
        public bool $isRead,
        private string $updatedAt,
        public FormEntryWorkflow $workflow = new FormEntryWorkflow(),
    ) {
    }

    public function entryAdminUrl(): string
    {
        return admin_url(sprintf('admin.php?page=gf_entries&view=entry&id=%d&lid=%d', $this->formId, $this->entryId));
    }

    public function version(): string
    {
        $parts = [$this->entryId, $this->formId, $this->status->value, (int) $this->isRead, $this->updatedAt];
        if ($this->workflow->revision !== '') {
            $parts[] = $this->workflow->revision;
        }

        return substr(hash('sha256', implode('|', $parts)), 0, 12);
    }

    /**
     * @param array<int|string, mixed> $entry
     * @param array<string, mixed> $form
     */
    public static function fromEntry(array $entry, array $form): self
    {
        $entryId = (int) rgar($entry, 'id');
        $currency = (string) rgar($entry, 'currency');
        $formFields = rgar($form, 'fields');
        $fields = [];
        $replyTo = null;

        foreach (is_array($formFields) ? $formFields : [] as $field) {
            if (!$field instanceof \GF_Field) {
                continue;
            }

            $kind = FormFieldKind::fromField($field);
            if ($kind === FormFieldKind::Skipped) {
                continue;
            }

            $value = self::value($field, $entry, $currency, $kind);
            if ($value === '') {
                continue;
            }

            $fields[] = new FormSubmissionField(self::label($field), $value, $kind);

            if ($replyTo === null && (string) $field->get_input_type() === 'email' && is_email($value) !== false) {
                $replyTo = $value;
            }
        }

        return new self(
            formId: (int) rgar($form, 'id'),
            formTitle: self::plain((string) rgar($form, 'title'), true),
            entryId: $entryId,
            submittedAt: self::submittedAt((string) rgar($entry, 'date_created')),
            sourceUrl: (string) rgar($entry, 'source_url'),
            fields: $fields,
            replyTo: $replyTo,
            status: FormEntryStatus::from((string) rgar($entry, 'status')),
            isRead: (bool) rgar($entry, 'is_read'),
            updatedAt: (string) rgar($entry, 'date_updated'),
            workflow: FormEntryWorkflow::forEntry($entryId),
        );
    }

    /**
     * @param array<int|string, mixed> $entry
     */
    private static function value(\GF_Field $field, array $entry, string $currency, FormFieldKind $kind): string
    {
        $display = \GFCommon::get_lead_field_display(
            $field,
            \GFFormsModel::get_lead_field_value($entry, $field),
            $currency,
            true,
            'text',
            'email',
        );

        return is_scalar($display) ? self::plain((string) $display, $kind->stripsMarkup()) : '';
    }

    private static function label(\GF_Field $field): string
    {
        $label = self::plain((string) \GFCommon::get_label($field), true);

        $id = $field->id ?? '';

        return $label !== '' ? $label : sprintf(__('Veld %s', 'minomarkt'), is_scalar($id) ? (string) $id : '');
    }

    private static function submittedAt(string $dateCreated): \DateTimeImmutable
    {
        $utc = \DateTimeImmutable::createFromFormat('Y-m-d H:i:s', $dateCreated, new \DateTimeZone('UTC'));

        return $utc === false ? current_datetime() : $utc->setTimezone(wp_timezone());
    }

    private static function plain(string $text, bool $stripTags): string
    {
        $text = $stripTags ? wp_strip_all_tags($text) : $text;

        return trim(html_entity_decode($text, ENT_QUOTES | ENT_HTML5, 'UTF-8'));
    }
}
