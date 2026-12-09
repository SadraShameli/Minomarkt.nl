<?php

declare(strict_types=1);

namespace App\Admin\Interaction;

enum FormFieldType
{
    case Text;

    case Integer;

    case Money;

    case Discount;

    case Date;

    case Time;

    case Choice;

    case Boolean;
}
