<?php

declare(strict_types=1);

namespace App\Forms;

use App\Core\Feedback\FormReplyStatus;
use App\Forms\Definition\FormDefinition;

final readonly class SiteForm
{
    public int $id;

    public string $button;

    public string $noteHtml;

    public bool $isInline;

    public ?FormOutcome $outcome;

    /** @var list<FormField> */
    public array $fields;

    private FormDefinition $definition;

    public function __construct(public FormKind $kind)
    {
        $this->definition = $kind->definition();
        $this->id = $kind->value;
        $this->fields = $this->definition->fields();
        $this->button = $this->definition->button();
        $this->noteHtml = $this->definition->noteHtml();
        $this->isInline = $kind === FormKind::Newsletter;
        $this->outcome = SubmittedForm::outcome($kind);
    }

    public static function find(mixed $id): ?self
    {
        $kind = FormKind::fromField($id);

        return $kind !== null ? new self($kind) : null;
    }

    public function elementId(?FormField $field = null): string
    {
        return 'mino-form-' . $this->id . ($field !== null ? '-' . $field->id : '');
    }

    public function value(FormField $field): string
    {
        return SubmittedForm::value($this->kind, $field->id);
    }

    public function error(FormField $field): string
    {
        return $this->outcome->errors[$field->id] ?? '';
    }

    public function startUrl(): string
    {
        return FormStart::url();
    }

    public function isSent(): bool
    {
        return $this->outcome?->status === FormReplyStatus::Sent;
    }

    public function field(FormControl $control): ?FormField
    {
        return array_find($this->fields, static fn (FormField $field): bool => $field->control === $control);
    }
}
