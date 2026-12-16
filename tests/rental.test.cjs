const {test} = require('node:test');
const assert = require('node:assert/strict');
const {RentalPermits} = require('../dist/nodes/RentalPermits/RentalPermits.node.js');
const node = new RentalPermits();
test('example loads the exact published node name and coverage operation',()=>{
    const pkg=require('../package.json');
    const step=require('../example.json').nodes.find(n=>n.name==='Coverage');
    assert.equal(pkg.name,'n8n-nodes-civicdataforge-rental-permits');
    assert.equal(step.type,pkg.name+'.'+node.description.name);
    assert.equal(step.parameters.operation,'coverage');
});
test('33 free choices include Sarasota city, not county; keep unpublished Houston standing null',async()=>{
    const options=node.description.properties.find(p=>p.name==='city').options;
    assert.equal(options.length,33);
    assert.equal(new Set(options.map(o=>o.value)).size,33);
    assert.equal(options.find(o=>o.value==='sarasota_city_fl').name,'Sarasota, FL');
    assert(!options.some(o=>o.value==='sarasota_county_fl'));
    const items=['sarasota_city_fl','houston'].map(city=>({operation:'check',city,address:'123 Example St'}));
    const rows=await run(items,({body})=>{
        const {city,address}=body.lines[0];
        return {results:[{address,rules_key:city,result:'has_permit',status:city==='houston'?null:'Approved',expiration_date:'2027-12-31'}]};
    });
    assert.equal(rows[0].json.location_key,'sarasota_city_fl');
    assert.equal(rows[1].json.status,null);
    await assert.rejects(run([items[0]],()=>({results:[{address:items[0].address,result:'has_permit',rules_key:'sarasota_county_fl'}]})));
});
const check = { operation:'check', city:'bend', address:'60822 ONYX ST', unrelated:'private' };
const catalog = {jurisdictions:[{key:'bend',label:'Bend, OR'},{key:'other',label:'Other'}], orderable_keys:['other'],paused_jurisdictions:{marin:'paused'}};
const run = async (items, httpRequest, soft=false) => (await node.execute.call({
    getInputData:()=>items,getNodeParameter:(key,i)=>items[i][key],getNode:()=>({name:'test',type:'rentalPermits',typeVersion:1}),
    continueOnFail:()=>soft,helpers:{httpRequest},
}))[0];
test('no credentials, read-only catalog separates free, orderable and paused with one fetch', async()=>{
    assert.deepEqual(node.description.credentials[0].displayOptions.show.operation,['report','history']);
    let calls=0;
    const rows = await run([{operation:'coverage'},{operation:'coverage'}],q=>{
        calls++;
        assert.equal(q.url,'https://civicdataforge.steellantern.com/api/permit-intake');
        assert.equal(q.method,'GET');
        return catalog;
    });
    assert.equal(calls,1);
    assert.deepEqual(rows.slice(0,3).map(r=>[r.json.lookup,r.json.orderable,r.json.paused]),[['permit',false,false],['not_in_picker',true,false],['project_only',false,true]]);
    assert.equal(rows[5].pairedItem.item,1);
});
test('source statuses survive intact and unrelated fields stay local',async()=>{
    for(const result of ['source_unavailable','close_match','has_permit','expired','no_permit_found','audit_only']){
        const [row]=await run([check],q=>{
            assert.equal(q.url,'https://civicdataforge.steellantern.com/api/free-check');
            assert.equal(q.method,'POST');
            assert.deepEqual(q.body,{lines:[{city:'bend',address:check.address}]});
            return {results:[{result,address:check.address,review_required:true}]};
        });
        assert.equal(row.json.result,result);
        assert.equal(row.json.review_required,true);
    }
});
test('reject malformed and crossed results, bad catalogs, and invalid inputs',async()=>{
    for (const data of [{},{results:[]},{results:[{},{}]},{results:[{result:'has_permit',address:'not requested'}]},{results:[{result:'has_permit',address:check.address,rules_key:'denver'}]}]) await assert.rejects(run([check],()=>data));
    for (const data of [{},{...catalog,orderable_keys:['marin']},{...catalog,jurisdictions:[]}]) await assert.rejects(run([{operation:'coverage'}],()=>data));
    let calls=0;
    for (const values of [{city:'constructor'},{city:'unknown'},{address:' '},{address:'a\nb'},{address:'x'.repeat(301)},{operation:'buy'}]) await assert.rejects(run([{...check,...values}],()=>calls++));
    assert.equal(calls,0);
});
test('continue on error never invents a missing record and preserves item links',async()=>{
    let count=0;
    const rows=await run([check,check],()=>{if(!count++)throw Error('429');return {results:[{result:'close_match',address:check.address}]};},true);
    assert.deepEqual(rows[0],{json:{error:'Daily lookup limit reached'},pairedItem:{item:0}});
    assert.equal(rows[1].pairedItem.item,1);
    assert.equal(rows[1].json.result,'close_match');
});
