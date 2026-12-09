<?php

declare(strict_types=1);

namespace App\Cli\Cache;

interface CacheFlusher
{
    /**
     * @return list<string>
     */
    public function flush(): array;
}
