<?php

declare(strict_types=1);

namespace App\Admin\Action;

use App\Admin\Report\DocumentFormat;

final readonly class SalesExportInput implements AdminActionInput, AdminActionOutcome
{
    public function __construct(public DocumentFormat $format, public string $token)
    {
        if (preg_match('/^[0-9a-f]{16}$/D', $token) !== 1) {
            throw InvalidAdminActionInput::forField(AdminActionKey::SalesExport, 'report');
        }
    }

    public static function parse(string $format, string $token): self
    {
        $type = DocumentFormat::tryFrom($format);
        if ($type === null) {
            throw InvalidAdminActionInput::forField(AdminActionKey::SalesExport, 'format');
        }

        return new self($type, $token);
    }

    public function argument(): string
    {
        return $this->format->value . '.' . $this->token;
    }

    /** @return array{format: string, token: string} */
    public function jsonSerialize(): array
    {
        return ['format' => $this->format->value, 'token' => $this->token];
    }

    /** @return array{format: string} */
    public function auditFields(): array
    {
        return ['format' => $this->format->value];
    }
}
