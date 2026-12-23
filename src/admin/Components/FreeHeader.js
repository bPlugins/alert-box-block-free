import { __ } from '@wordpress/i18n';

import HeaderBase from '../../../../bpl-tools/Admin/Header/Base';
import Button from '../../../../bpl-tools/Components/Button/Button';
import { upgradeProIcon } from '../../../../bpl-tools/Admin/utils/icons';

/**
 * The dashboard header for this free plugin, the same as bpl-tools Admin/Header/Free: an
 * "Our Plugins" link to the local Our Plugins tab and an "Upgrade Pro" button to the local
 * Pricing tab. Kept in the plugin so the strings use this plugin's text domain.
 */
const FreeHeader = (props) => <HeaderBase {...props} buttons={<>
	{props.displayOurPlugins && <a className='linkButton' href='#/our-plugins'>{__('Our Plugins', 'alert-box-block')}</a>}

	<Button className='upgrade' href='#/pricing'>
		{upgradeProIcon}
		{__('Upgrade Pro', 'alert-box-block')}
	</Button>
</>} />;
export default FreeHeader;
