<?php

declare(strict_types=1);

namespace App\Admin\Action\Order;

use App\Admin\Action\AdminActionInput;
use App\Admin\Action\AdminActionKey;
use App\Admin\Action\InvalidAdminActionInput;

final readonly class OrderNoteAddInput implements AdminActionInput
{
    public const MAX_TEXT_LENGTH = 1000;

    private const SEPARATOR = ' ';

    private const NUMBER_PREFIX = '#';

    public string $text;

    public function __construct(
        public int $orderId,
        string $text,
    ) {
        if ($orderId <= 0) {
            throw InvalidAdminActionInput::forField(AdminActionKey::OrderNoteAdd, 'orderId');
        }

        $text = mb_substr(trim($text), 0, self::MAX_TEXT_LENGTH);
        if ($text === '') {
            throw InvalidAdminActionInput::forField(AdminActionKey::OrderNoteAdd, 'text');
        }

        $this->text = $text;
    }

    public static function parse(string $orderId, string $text): self
    {
        $orderId = ltrim(trim($orderId), self::NUMBER_PREFIX);
        if (!ctype_digit($orderId)) {
            throw InvalidAdminActionInput::forField(AdminActionKey::OrderNoteAdd, 'orderId');
        }

        return new self((int) $orderId, $text);
    }

    public static function fromArgument(string $argument): self
    {
        [$orderId, $text] = array_pad(explode(self::SEPARATOR, trim($argument), 2), 2, '');

        return self::parse($orderId, $text);
    }

    /**
     * @param array<string, mixed> $data
     */
    public static function fromArray(array $data): self
    {
        $orderId = $data['orderId'] ?? null;
        $text = $data['text'] ?? null;
        if (!is_int($orderId) || !is_string($text)) {
            throw InvalidAdminActionInput::forField(AdminActionKey::OrderNoteAdd, 'input');
        }

        return new self($orderId, $text);
    }

    /**
     * @return array{orderId: int, text: string}
     */
    public function jsonSerialize(): array
    {
        return ['orderId' => $this->orderId, 'text' => $this->text];
    }
}
