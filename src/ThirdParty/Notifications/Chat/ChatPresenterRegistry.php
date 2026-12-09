<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Chat;

final class ChatPresenterRegistry
{
    /** @var array<string, ChatPresenter> */
    private array $presenters = [];

    public function register(ChatPresenter $presenter): self
    {
        $this->presenters[$presenter->platform()->value] = $presenter;

        return $this;
    }

    public function for(ChatPlatform $platform): ChatPresenter
    {
        return $this->presenters[$platform->value]
            ?? throw new \LogicException(sprintf('No chat presenter registered for %s.', $platform->label()));
    }
}
