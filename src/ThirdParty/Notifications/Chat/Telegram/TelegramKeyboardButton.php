<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Chat\Telegram;

final readonly class TelegramKeyboardButton
{
    private const COPY_TEXT_MAX_LENGTH = 256;

    private function __construct(
        public string $text,
        public ?string $callbackData,
        public ?string $url,
        public ?string $copyText,
        public bool $disabled,
        public ?TelegramButtonStyle $style,
    ) {
    }

    public static function callback(string $text, string $callbackData, ?TelegramButtonStyle $style = null): self
    {
        return new self($text, $callbackData, null, null, false, $style);
    }

    public static function url(string $text, string $url): self
    {
        return new self($text, null, $url, null, false, null);
    }

    public static function copyText(string $text, string $value): self
    {
        return new self($text, null, null, mb_substr($value, 0, self::COPY_TEXT_MAX_LENGTH), false, null);
    }

    public static function disabled(string $text): self
    {
        return new self($text, null, null, null, true, null);
    }

    /**
     * @return array<string, mixed>
     */
    public function toPayload(): array
    {
        $payload = ['text' => $this->text];

        if ($this->callbackData !== null) {
            $payload['callback_data'] = $this->callbackData;
        } elseif ($this->url !== null) {
            $payload['url'] = $this->url;
        } elseif ($this->copyText !== null) {
            $payload['copy_text'] = ['text' => $this->copyText];
        } else {
            $payload['disabled'] = new \stdClass();
        }

        if ($this->style !== null) {
            $payload['style'] = $this->style->value;
        }

        return $payload;
    }
}
