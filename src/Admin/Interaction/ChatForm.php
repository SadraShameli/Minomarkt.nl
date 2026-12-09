<?php

declare(strict_types=1);

namespace App\Admin\Interaction;

use App\Admin\Action\AdminActionKey;

final readonly class ChatForm
{
    public const MAX_TITLE_LENGTH = 45;

    public const MAX_FIELDS = 5;

    private const CONTEXT_PATTERN = '/^[A-Za-z0-9_.\-]{0,32}$/';

    /**
     * @param list<FormField> $fields
     */
    public function __construct(
        public string $title,
        public AdminActionKey $submitAction,
        public array $fields,
        public string $context = '',
    ) {
        $length = mb_strlen($title);
        if ($length < 1 || $length > self::MAX_TITLE_LENGTH) {
            throw new \InvalidArgumentException(sprintf('A form title holds 1 to %d characters.', self::MAX_TITLE_LENGTH));
        }

        if ($fields === [] || count($fields) > self::MAX_FIELDS) {
            throw new \InvalidArgumentException(sprintf('A form holds 1 to %d fields, got %d.', self::MAX_FIELDS, count($fields)));
        }

        if (preg_match(self::CONTEXT_PATTERN, $context) !== 1) {
            throw new \InvalidArgumentException('A form context holds at most 32 characters from [A-Za-z0-9_.-].');
        }
    }

    public function field(int $step): ?FormField
    {
        return $this->fields[$step] ?? null;
    }

    /**
     * @param array<string, string> $raw
     */
    public function submit(array $raw): FormSubmission|FormField
    {
        $values = [];
        foreach ($this->fields as $field) {
            $value = $field->normalize($raw[$field->key] ?? '');
            if ($value === null) {
                return $field;
            }

            $values[$field->key] = $value;
        }

        return new FormSubmission($this->submitAction, $this->context, $values);
    }

    public function stepOf(string $key): ?int
    {
        foreach ($this->fields as $step => $field) {
            if ($field->key === $key) {
                return $step;
            }
        }

        return null;
    }
}
