<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Chat\Telegram;

final readonly class SendOptions
{
    public function __construct(
        public bool $disableNotification = false,
        public bool $protectContent = false,
        public ?int $messageThreadId = null,
        public ?ReplyParameters $replyParameters = null,
        public bool $linkPreviewDisabled = true,
        public ?EphemeralMessageParameters $ephemeral = null,
    ) {
    }

    public function inThread(?int $threadId): self
    {
        return new self($this->disableNotification, $this->protectContent, $threadId, $this->replyParameters, $this->linkPreviewDisabled, $this->ephemeral);
    }

    public function asEphemeral(EphemeralMessageParameters $ephemeral, ?ReplyParameters $replyParameters = null): self
    {
        return new self($this->disableNotification, $this->protectContent, $this->messageThreadId, $replyParameters ?? $this->replyParameters, $this->linkPreviewDisabled, $ephemeral);
    }
}
