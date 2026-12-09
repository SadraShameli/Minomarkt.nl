<?php

declare(strict_types=1);

namespace App\Core\Feedback;

use App\Helpers\Toast;

final class ToastQueue
{
    /** @var list<Toast> */
    private array $messages = [];

    public function add(Toast $toast): void
    {
        $this->messages[] = $toast;
    }

    /** @return list<Toast> */
    public function all(): array
    {
        return $this->messages;
    }
}
