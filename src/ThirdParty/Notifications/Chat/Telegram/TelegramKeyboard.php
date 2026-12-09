<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Chat\Telegram;

final readonly class TelegramKeyboard
{
    private const PLACEHOLDER_MAX_LENGTH = 64;

    /**
     * @param list<list<TelegramKeyboardButton>> $rows
     */
    private function __construct(
        public array $rows,
        public ?string $forceReplyPlaceholder,
    ) {
    }

    /**
     * @param list<list<TelegramKeyboardButton>> $rows
     */
    public static function inline(array $rows): ?self
    {
        $rows = array_values(array_filter($rows, static fn (array $row): bool => $row !== []));

        return $rows !== [] ? new self($rows, null) : null;
    }

    public static function forceReply(string $placeholder): self
    {
        return new self([], mb_substr($placeholder, 0, self::PLACEHOLDER_MAX_LENGTH));
    }

    /**
     * @return array<string, mixed>
     */
    public function toPayload(): array
    {
        if ($this->forceReplyPlaceholder !== null) {
            return [
                'force_reply' => true,
                'input_field_placeholder' => $this->forceReplyPlaceholder,
                'selective' => true,
            ];
        }

        return ['inline_keyboard' => array_map(
            static fn (array $row): array => array_map(static fn (TelegramKeyboardButton $button): array => $button->toPayload(), $row),
            $this->rows,
        )];
    }
}
