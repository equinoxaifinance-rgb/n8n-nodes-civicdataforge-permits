import type {
	IAuthenticateGeneric,
	ICredentialTestRequest,
	ICredentialType,
	Icon,
	INodeProperties,
} from 'n8n-workflow';

export class CdfReportApi implements ICredentialType {
	name = 'cdfReportApi';

	displayName = 'CivicDataForge Report API';

	icon: Icon = { light: 'file:cdf.svg', dark: 'file:cdf.svg' };

	documentationUrl = 'https://civicdataforge.steellantern.com/permit-audit';

	properties: INodeProperties[] = [
		{
			displayName: 'Private Report Reference',
			name: 'reportToken',
			type: 'string',
			typeOptions: { password: true },
			default: '',
			required: true,
			description: 'Private session_id from your purchased report link. Use one credential per order. Never paste the full link.',
		},
	];

	authenticate: IAuthenticateGeneric = {
		type: 'generic',
		properties: {
			headers: {
				Authorization: '=Bearer {{$credentials.reportToken}}',
			},
		},
	};

	test: ICredentialTestRequest = {
		request: {
			baseURL: 'https://civicdataforge.steellantern.com',
			url: '/api/fulfillment',
			method: 'GET',
			disableFollowRedirect: true,
		},
	};
}
