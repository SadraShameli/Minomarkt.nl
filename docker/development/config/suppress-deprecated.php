<?php

set_error_handler(static function (int $errno, string $errstr, string $errfile, int $errline): bool {
    if ($errno === E_DEPRECATED || $errno === E_USER_DEPRECATED) {
        return true;
    }
    return false;
}, E_ALL);
