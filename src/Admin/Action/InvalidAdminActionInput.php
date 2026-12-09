<?php

declare(strict_types=1);

namespace App\Admin\Action;

final class InvalidAdminActionInput extends \InvalidArgumentException
{
    private string $field = '';

    private string $reason = '';

    public static function forField(AdminActionKey $action, string $field, string $reason = ''): self
    {
        $exception = new self(sprintf('Invalid input field "%s" for admin action "%s".', $field, $action->value));
        $exception->field = $field;
        $exception->reason = $reason;

        return $exception;
    }

    public function field(): string
    {
        return $this->field;
    }

    public function reason(): string
    {
        return $this->reason;
    }
}
