<?php

declare(strict_types=1);

namespace App\Admin\Interaction;

use App\Admin\Action\AdminActionKey;

final readonly class ChatFormSession
{
    /**
     * @param array<string, string> $values
     */
    public function __construct(
        public AdminActionKey $action,
        public string $context,
        public array $values = [],
    ) {
    }

    public static function start(ChatForm $form): self
    {
        return new self($form->submitAction, $form->context);
    }

    public function nextStep(ChatForm $form): ?int
    {
        foreach ($form->fields as $step => $field) {
            if (!array_key_exists($field->key, $this->values)) {
                return $step;
            }
        }

        return null;
    }

    public function with(string $key, string $value): self
    {
        return new self($this->action, $this->context, [...$this->values, $key => $value]);
    }

    public function without(string $key): self
    {
        $values = $this->values;
        unset($values[$key]);

        return new self($this->action, $this->context, $values);
    }

    public function submission(): FormSubmission
    {
        return new FormSubmission($this->action, $this->context, $this->values);
    }
}
