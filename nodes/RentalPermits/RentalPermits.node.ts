import type { IDataObject, IExecuteFunctions, INodeExecutionData, INodeType, INodeTypeDescription } from 'n8n-workflow';
import { NodeConnectionTypes, NodeOperationError } from 'n8n-workflow';

const base = 'https://civicdataforge.steellantern.com/api';
const locations: Record<string, string> = {
	albuquerque: 'Albuquerque, NM',
	arlington: 'Arlington, TX',
	asheville: 'Asheville, NC',
	aspen: 'Aspen, CO',
	bend: 'Bend, OR',
	chicago: 'Chicago, IL',
	coconino: 'Coconino County, AZ',
	cody_wy: 'Cody, WY',
	cook_county_mn: 'Cook County, MN',
	covington_ky: 'Covington, KY',
	denver: 'Denver, CO',
	houston: 'Houston, TX',
	huntington_beach: 'Huntington Beach, CA',
	independence_mo: 'Independence, MO',
	kansas_city: 'Kansas City, MO',
	key_west_fl: 'Key West, FL',
	las_vegas: 'Las Vegas, NV',
	little_rock_ar: 'Little Rock, AR',
	louisville: 'Louisville, KY',
	marin: 'Marin County, CA',
	minneapolis_mn: 'Minneapolis, MN',
	nashville: 'Nashville, TN',
	new_orleans: 'New Orleans, LA',
	nyc: 'New York City, NY',
	norfolk: 'Norfolk, VA',
	north_las_vegas_nv: 'North Las Vegas, NV',
	orlando: 'Orlando, FL',
	sacramento: 'Sacramento, CA',
	san_bernardino: 'San Bernardino County, CA',
	san_luis_obispo_county_ca: 'San Luis Obispo County, CA',
	sarasota_city_fl: 'Sarasota, FL',
	scottsdale: 'Scottsdale, AZ',
	seattle: 'Seattle, WA',
};

function markets(this: IExecuteFunctions, data: IDataObject): IDataObject[] {
	const { jurisdictions, orderable_keys: active, paused_jurisdictions: paused } = data as Record<string, unknown>;
	if (!Array.isArray(jurisdictions) || !jurisdictions.length || !Array.isArray(active) ||
		!paused || typeof paused !== 'object' || Array.isArray(paused)) throw new NodeOperationError(this.getNode(), 'Incomplete market catalog');
	const seen = new Map<string, string>();
	for (const row of jurisdictions as IDataObject[]) {
		const { key, label } = row;
		if (typeof key !== 'string' || !key || typeof label !== 'string' || !label || seen.has(key)) throw new NodeOperationError(this.getNode(), 'Invalid market entry');
		seen.set(key, label);
	}
	for (const key of Object.keys(paused)) {
		if (seen.has(key) || active.includes(key)) throw new NodeOperationError(this.getNode(), 'Conflicting market availability');
		seen.set(key, locations[key] ?? key);
	}
	if (active.some(k => typeof k !== 'string' || !seen.has(k))) throw new NodeOperationError(this.getNode(), 'Unknown market in order list');
	return Array.from(seen, ([key, label]) => ({
		key, label, orderable: active.includes(key), paused: Object.hasOwn(paused, key),
		lookup: key === 'marin' ? 'project_only' : Object.hasOwn(locations, key) ? 'permit' : 'not_in_picker',
	}));
}

export class RentalPermits implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'CivicDataForge Rental Permits',
		name: 'rentalPermits',
		icon: { light: 'file:cdf.svg', dark: 'file:cdf.svg' },
		group: ['transform'],
		version: 1,
		subtitle: '={{$parameter["operation"]}}',
		description: 'Check rental permits, follow rule changes and read purchased reports',
		credentials: [{name:'cdfReportApi',required:true,displayOptions:{show:{operation:['report','history']}}}],
		defaults: { name: 'CivicDataForge Rental Permits' },
		usableAsTool: true,
		inputs: [NodeConnectionTypes.Main],
		outputs: [NodeConnectionTypes.Main],
		properties: [
			{ displayName:'Resource',name:'resource',type:'options',noDataExpression:true,options:[{name:'Market',value:'market'},{name:'Report',value:'report'}],default:'market'},
			{ displayName: 'Operation', name: 'operation', type: 'options', noDataExpression: true, displayOptions:{show:{resource:['market']}},
				options: [
					{ name: 'Check Address', value: 'check', action: 'Check a rental address' },
					{ name: 'List Coverage', value: 'coverage', action: 'List rental permit coverage' },
					{ name: 'List Rule Changes', value: 'changes', action: 'List rule changes' },
				], default: 'coverage' },
			{ displayName: 'Operation', name: 'operation', type: 'options', noDataExpression: true,displayOptions:{show:{resource:['report']}},
				options:[
					{ name: 'Get Monitoring History', value: 'history', action: 'Get monitoring history' },
					{ name: 'Get Purchased Report', value: 'report', action: 'Get a purchased permit report' },
					{ name: 'Prepare Order', value: 'order', action: 'Prepare an order without charging' },
				],default:'report'},
			{displayName:'Plan',name:'plan',type:'options',required:true,default:'audit',options:[{name:'Single Audit',value:'audit'},{name:'Weekly Monitoring',value:'monitoring'},{name:'Portfolio',value:'portfolio'}],displayOptions:{show:{operation:['order']}}},
			{displayName:'Market Key',name:'market',type:'string',default:'',required:true,description:'Use an orderable key from List Coverage',displayOptions:{show:{operation:['order']}}},
			{displayName:'Addresses',name:'addresses',type:'string',typeOptions:{rows:5},default:'',required:true,description:'One address per line in this market. Saves the order and returns checkout for manual payment.',displayOptions:{show:{operation:['order']}}},
			{ displayName: 'Location', name: 'city', type: 'options', required: true, default: '',
				options: Object.entries(locations).map(([value, name]) => ({ value, name: value === 'marin' ? name + ' (Projects Only)' : name })),
				displayOptions: { show: { operation: ['check'] } } },
			{ displayName: 'Street Address', name: 'address', type: 'string', required: true, default: '',
				placeholder: 'e.g. 60822 ONYX ST', description: 'House number, street and unit if applicable',
				displayOptions: { show: { operation: ['check'] } } },
		],
	};

	async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
		const items = this.getInputData();
		const out: INodeExecutionData[] = [];
		let cache: IDataObject[] | undefined;
		for (let i = 0; i < items.length; i++) {
			try {
				const operation = this.getNodeParameter('operation', i);
				if (operation === 'history' || operation === 'report') {
					const data = await this.helpers.httpRequestWithAuthentication.call(this,'cdfReportApi',{method:'GET',url:base+'/fulfillment',disableFollowRedirect:true,json:true,timeout:30000});
					if(data?.schema_version!=='civicdataforge.buyer-fulfillment.v1'||!['SUCCEEDED','REVIEW_REQUIRED'].includes(data.fulfillment_state)||data.refund_state!=='NONE') throw new NodeOperationError(this.getNode(),'Report unavailable');
					if(operation==='history'&&!Array.isArray(data.monitoring?.history))throw new NodeOperationError(this.getNode(),'Monitoring history unavailable');
					out.push({json:operation==='history'?{history:data.monitoring.history}:data,pairedItem:{item:i}});
					continue;
				}
				if(operation==='changes'){
					const data=await this.helpers.httpRequest({method:'GET',url:base+'/rules',json:true,timeout:20000});
					if(!Array.isArray(data?.latest_changes)||!Array.isArray(data?.cities))throw new NodeOperationError(this.getNode(),'Rule data unavailable');
					out.push({json:{changes:data.latest_changes,cities:data.cities},pairedItem:{item:i}});continue;
				}
				if(operation==='order'){
					const plan=String(this.getNodeParameter('plan',i)),jurisdiction=String(this.getNodeParameter('market',i)).trim();
					const addresses=String(this.getNodeParameter('addresses',i)).split(/\r?\n/).map(a=>a.trim()).filter(Boolean);
					if(!['audit','monitoring','portfolio'].includes(plan)||!/^\w+$/.test(jurisdiction)||!addresses.length||addresses.length>100||new Set(addresses).size!==addresses.length)throw new NodeOperationError(this.getNode(),'Enter one market and distinct addresses');
					const data=await this.helpers.httpRequest({method:'POST',url:base+'/permit-intake',json:true,timeout:30000,body:{plan,jurisdiction,addresses},disableFollowRedirect:true});
					if(data?.intake_state!=='READY_FOR_PAYMENT'||data.address_count!==addresses.length||data.evidence_estimate?.paid_result_included!==false||!/^https:\/\/(checkout|buy)\.stripe\.com\//.test(data.checkout_url))throw new NodeOperationError(this.getNode(),'Checkout was not confirmed');
					out.push({json:{checkout_url:data.checkout_url,price:data.price,expires_at:data.expires_at,address_count:data.address_count},pairedItem:{item:i}});continue;
				}
				if (operation === 'coverage') {
					cache ??= markets.call(this, await this.helpers.httpRequest({ method: 'GET', url: base + '/permit-intake', json: true, timeout: 15000 }));
					for (const json of cache) out.push({ json: { ...json }, pairedItem: { item: i } });
					continue;
				}
				if (operation !== 'check') throw new NodeOperationError(this.getNode(), 'Select an operation');
				const city = this.getNodeParameter('city', i);
				const street = this.getNodeParameter('address', i);
				if (typeof city !== 'string' || !Object.hasOwn(locations, city)) throw new NodeOperationError(this.getNode(), 'Choose a location from the list');
				if (typeof street !== 'string' || !street.trim() || street.trim().length > 300 || /[\r\n]/.test(street)) throw new NodeOperationError(this.getNode(), 'Enter one street address of up to 300 characters');
				const body = { lines: [{ city, address: street.trim() }] };
				const data = await this.helpers.httpRequest({ method: 'POST', url: base + '/free-check', body, json: true, timeout: 30000 });
				const row = data?.results?.[0];
				if (!Array.isArray(data?.results) || data.results.length !== 1 || typeof row?.result !== 'string' || !row.result) {
					throw new NodeOperationError(this.getNode(), 'Expected one address result');
				}
				if (row.address !== street.trim() || (row.rules_key && row.rules_key !== city)) throw new NodeOperationError(this.getNode(), 'Address or location did not match the request');
				out.push({ json: { ...row, checked_at: row.checked_at ?? data.checked_at ?? null, location_key: city, rules: data.rules ?? {}, how: data.how ?? null }, pairedItem: { item: i } });
			} catch (error) {
				const message = error instanceof NodeOperationError ? error.message : error instanceof Error && /^(?:429|.*Too Many Requests.*)$/.test(error.message) ? 'Daily lookup limit reached' : 'Request failed. Check the market, order or report credential before retrying.';
				if (!this.continueOnFail()) throw new NodeOperationError(this.getNode(), message, { itemIndex: i });
				out.push({ json: { error: message }, pairedItem: { item: i } });
			}
		}
		return [out];
	}
}
