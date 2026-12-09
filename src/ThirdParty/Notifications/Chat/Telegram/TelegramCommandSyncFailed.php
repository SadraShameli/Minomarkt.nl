<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Chat\Telegram;

final class TelegramCommandSyncFailed extends \RuntimeException
{
    public function __construct(string $method, \WP_Error $error)
    {
        parent::__construct(sprintf('Telegram %s failed: %s', $method, $error->get_error_code()));
    }
}
