<?php

declare(strict_types=1);

namespace App\Legal;

enum LegalDrawing: string
{
    case Cookie = 'drawings/cookie';
    case Lock = 'drawings/lock';
}
