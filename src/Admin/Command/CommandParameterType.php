<?php

declare(strict_types=1);

namespace App\Admin\Command;

enum CommandParameterType
{
    case Text;

    case Integer;

    case Decimal;

    case Date;

    case Choice;
}
