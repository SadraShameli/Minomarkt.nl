<?php

declare(strict_types=1);

namespace App\Admin\Action\Print;

use App\Admin\Action\AdminActionInput;
use App\Admin\Action\AdminActionKey;
use App\Admin\Action\AdminActionOutcome;
use App\Admin\Action\InvalidAdminActionInput;
use App\Admin\Report\DocumentFormat;

final readonly class ReceiptExportInput implements AdminActionInput, AdminActionOutcome
{
    public function __construct(public DocumentFormat $format, public int $orderId, public string $recipient)
    {
        if ($orderId <= 0 || !ctype_digit($recipient)) {
            throw InvalidAdminActionInput::forField(AdminActionKey::ReceiptExport, 'receipt');
        }
    }

    public static function parse(string $format, string $order, string $recipient): self
    {
        $type = DocumentFormat::tryFrom($format) ?? throw InvalidAdminActionInput::forField(AdminActionKey::ReceiptExport, 'format');
        $orderId = ctype_digit($order) ? filter_var($order, FILTER_VALIDATE_INT) : false;
        if ($orderId === false) {
            throw InvalidAdminActionInput::forField(AdminActionKey::ReceiptExport, 'orderId');
        }

        return new self($type, $orderId, $recipient);
    }

    public function argument(): string
    {
        return sprintf('%s.%d.%s', $this->format->value, $this->orderId, $this->recipient);
    }

    /** @return array{format: string, orderId: int, recipient: string} */
    public function jsonSerialize(): array
    {
        return ['format' => $this->format->value, 'orderId' => $this->orderId, 'recipient' => $this->recipient];
    }

    /** @return array{format: string, orderId: string} */
    public function auditFields(): array
    {
        return ['format' => $this->format->value, 'orderId' => (string) $this->orderId];
    }
}
