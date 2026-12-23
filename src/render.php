<?php
if ( ! defined( 'ABSPATH' ) ) { exit; }
$alertboxblock_id = wp_unique_id( 'abbAlertBox-' );

// Alerts made before 1.1.4 show a Font Awesome icon class instead of an inline SVG.
if ( function_exists( 'alertboxblock_free_uses_legacy_icon' ) && alertboxblock_free_uses_legacy_icon( $attributes ) ) {
	wp_enqueue_style( 'alertboxblock-font-awesome' );
}
?>
<div
	<?php // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- get_block_wrapper_attributes() is properly escaped ?>
	<?php echo get_block_wrapper_attributes(); ?>
	id='<?php echo esc_attr( $alertboxblock_id ); ?>'
	<?php
	// Encoded with double encoding on: entity text saved in an attribute (for example &quot; or
	// &lt;img …&gt; typed as text) must reach the script as that same text. esc_attr() leaves
	// existing entities alone, so the browser decoded them into real quotes and tags, which broke
	// the JSON (the alert vanished) or turned text into markup. Real tags and quotes round-trip as before.
	?>
	data-attributes='<?php echo htmlspecialchars( wp_json_encode( $attributes ), ENT_QUOTES, 'UTF-8', true ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- htmlspecialchars() with ENT_QUOTES and double encoding is the attribute escape here, see above. ?>'
></div>
