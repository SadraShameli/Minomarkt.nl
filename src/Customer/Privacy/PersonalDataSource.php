<?php

declare(strict_types=1);

namespace App\Customer\Privacy;

interface PersonalDataSource
{
    /**
     * @return list<PersonalDataItem>
     */
    public function export(int $userId): array;

    public function erase(int $userId): ErasureResult;
}
