<?php

declare(strict_types=1);

namespace App\Admin\Interaction;

final class CallbackCodeIndex
{
    /** @var array<string, array<string, CallbackCode>> */
    private static array $indexes = [];

    /**
     * @param list<CallbackCode> $cases
     */
    public static function find(array $cases, string $code): ?CallbackCode
    {
        if ($cases === []) {
            return null;
        }

        return self::index($cases)[$code] ?? null;
    }

    /**
     * @param non-empty-list<CallbackCode> $cases
     * @return array<string, CallbackCode>
     */
    private static function index(array $cases): array
    {
        $enum = $cases[0]::class;

        if (isset(self::$indexes[$enum])) {
            return self::$indexes[$enum];
        }

        $index = [];
        foreach ($cases as $case) {
            $code = $case->code();
            if (isset($index[$code])) {
                throw new \LogicException(sprintf('%s::%s reuses callback code "%s" of %s.', $enum, $case->name, $code, $index[$code]->name));
            }

            $index[$code] = $case;
        }

        return self::$indexes[$enum] = $index;
    }
}
