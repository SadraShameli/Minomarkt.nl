<?php

declare(strict_types=1);

namespace App\Admin\Interaction;

use App\Admin\Screen\Screen;
use App\ThirdParty\Notifications\Chat\ChatDocument;

final readonly class Ack
{
    public const MAX_NOTICE_LENGTH = 200;

    private function __construct(
        public AckKind $kind,
        public ?string $message,
        public ?Screen $screen,
        public ?ChatForm $form,
        public int $formStep = 0,
        public ?ChatDocument $document = null,
    ) {
    }

    public static function silent(): self
    {
        return new self(AckKind::Silent, null, null, null);
    }

    public static function toast(string $message): self
    {
        return new self(AckKind::Toast, self::notice($message), null, null);
    }

    public static function alert(string $message): self
    {
        return new self(AckKind::Alert, self::notice($message), null, null);
    }

    public static function updateSource(Screen $screen, string $notice = ''): self
    {
        return new self(AckKind::UpdateSource, $notice !== '' ? self::notice($notice) : null, $screen, null);
    }

    public static function replyPrivately(Screen $screen): self
    {
        return new self(AckKind::ReplyPrivately, null, $screen, null);
    }

    public static function download(ChatDocument $document): self
    {
        return new self(AckKind::Download, null, null, null, document: $document);
    }

    public static function openForm(ChatForm $form, int $step = 0, string $notice = ''): self
    {
        return new self(AckKind::OpenForm, $notice !== '' ? self::notice($notice) : null, null, $form, max(0, min($step, count($form->fields) - 1)));
    }

    public static function dismiss(string $message = ''): self
    {
        return new self(AckKind::Dismiss, self::notice($message), null, null);
    }

    public function withFootnote(string $footnote): self
    {
        if ($this->screen !== null) {
            return new self($this->kind, $this->message, $this->screen->withFootnote($footnote), $this->form, $this->formStep);
        }

        if ($this->kind === AckKind::Toast || $this->kind === AckKind::Alert) {
            return new self($this->kind, self::notice(trim(($this->message ?? '') . "\n" . $footnote)), null, $this->form, $this->formStep);
        }

        return $this;
    }

    private static function notice(string $message): string
    {
        return mb_strlen($message) > self::MAX_NOTICE_LENGTH
            ? mb_substr($message, 0, self::MAX_NOTICE_LENGTH - 1) . '…'
            : $message;
    }
}
