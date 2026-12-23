<?php

declare(strict_types=1);

namespace App\Core\Feedback;

use App\Helpers\Toast;

final class ToastQueue
{
    private const string FETCH_DESTINATION = 'HTTP_SEC_FETCH_DEST';

    public const string FETCH_PURPOSE = 'HTTP_SEC_PURPOSE';

    /** @var list<Toast> */
    private array $messages = [];

    public function add(Toast $toast): void
    {
        $this->messages[] = $toast;
    }

    /** @return list<Toast> */
    public function release(): array
    {
        $messages = $this->messages;
        $this->messages = [];

        return self::isSeen() ? [...$messages, ...SessionNotices::take()] : $messages;
    }

    private static function isSeen(): bool
    {
        return isset($_SERVER[self::FETCH_PURPOSE]) || ($_SERVER[self::FETCH_DESTINATION] ?? 'document') === 'document';
    }
}
