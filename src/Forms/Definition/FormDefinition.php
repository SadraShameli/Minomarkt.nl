<?php

declare(strict_types=1);

namespace App\Forms\Definition;

use App\Forms\FormField;

interface FormDefinition
{
    /**
     * @return list<FormField>
     */
    public function fields(): array;

    public function button(): string;

    public function confirmation(): string;

    public function receiptSubject(): ?string;
}
