<?php

declare(strict_types=1);

if ( 'cli' !== PHP_SAPI ) {
	exit;
}

require __DIR__ . '/bootstrap.php';
$loader = new Loader();
$field  = $loader->load( dirname( __DIR__ ) . '/' );

$base = array( 'name' => 'acf[field_abc]', 'preview_size' => 'large', 'library' => 'all', 'mime_types' => '', 'required' => 0 );

$cases = array(
	'with image, focal 12.5/80'  => array( 'id' => 42, 'top' => '12.5', 'left' => '80' ),
	'with image, zero/zero'      => array( 'id' => 42, 'top' => '0', 'left' => '0' ),
	'with image, empty coords'   => array( 'id' => 42, 'top' => '', 'left' => '' ),
	'DELETED attachment id 999'  => array( 'id' => 999, 'top' => '30', 'left' => '30' ),
	'attachment record OK but file missing on disk (id 500)' => array( 'id' => 500, 'top' => '30', 'left' => '30' ),
	'no value at all'            => array(),
);

foreach ( $cases as $label => $value ) {
	echo "=== $label ===\n";
	ob_start();
	$field->render_field( array_merge( $base, array( 'value' => $value ) ) );
	$html = ob_get_clean();
	$html = preg_replace( '/\n\s*\n/', "\n", trim( $html ) );
	echo $html . "\n\n";
}
