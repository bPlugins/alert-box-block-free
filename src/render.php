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
>
	<?php
	// The settings travel in a child JSON script, never in a data- attribute: post content from a
	// user without unfiltered_html can carry any data- attribute (a Custom HTML block), but WordPress
	// strips <script> from it, so view.js only reads settings this file printed. JSON_HEX_TAG and
	// JSON_HEX_AMP write < > & as \u003C \u003E \u0026, so no text can close the script, and entity
	// text in a message (&quot;, &lt;img&gt; typed as text) reaches the script unchanged.
	?>
	<script type="application/json" class="alertboxblock-settings"><?php echo wp_json_encode( $attributes, JSON_HEX_TAG | JSON_HEX_AMP ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- JSON for a script element: JSON_HEX_TAG / JSON_HEX_AMP leave no < > & in the output. ?></script>
</div>
