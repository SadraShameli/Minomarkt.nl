<?php

add_action('upgrader_process_complete', function (): void {
    if (function_exists('opcache_reset')) {
        opcache_reset();
    }
});
