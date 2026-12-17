const {test}=require('node:test'),assert=require('node:assert/strict');
const {RentalPermits}=require('../dist/nodes/RentalPermits/RentalPermits.node.js');
const node=new RentalPermits();
test('Prepare Order requires a plan and rejects missing or invalid choices before intake',async()=>{
 const plan=node.description.properties.find(p=>p.name==='plan');
 assert.equal(plan.required,true);
 assert.deepEqual(plan.displayOptions.show.operation,['order']);
 assert.deepEqual(plan.options.map(o=>o.value),['audit','monitoring','portfolio']);
 let calls=0;
 for(const choice of [undefined,'','invalid']){
  await assert.rejects(run({operation:'order',market:'denver',addresses:'100 Main St',plan:choice},
   {httpRequest(){calls++}}));
 }
 assert.equal(calls,0);
});
const run=async(input,helpers)=> (await node.execute.call({getInputData:()=>[{}],getNode:()=>({name:'review',type:'rentalPermits',typeVersion:1}),getNodeParameter:k=>input[k],continueOnFail:()=>false,helpers}))[0][0].json;
test('order never pays or returns evidence and rejects an untrusted checkout',async()=>{
 const input={operation:'order',market:'denver',addresses:'100 Main St\n101 Main St',plan:'audit'};
 const handler=url=>({httpRequest(q){assert.equal(q.url,'https://civicdataforge.steellantern.com/api/permit-intake');assert.equal(q.disableFollowRedirect,true);assert.deepEqual(q.body.addresses,['100 Main St','101 Main St']);return {intake_state:'READY_FOR_PAYMENT',address_count:2,evidence_estimate:{paid_result_included:false},checkout_url:url,artifact:{shouldNotBeReturned:true}}}});
 const result=await run(input,handler('https://checkout.stripe.com/example'));assert.equal(result.artifact,undefined);
 await assert.rejects(run(input,handler('https://checkout.stripe.com.invalid/')));
 await assert.rejects(run({...input,addresses:'101 Main St\n101 Main St'},handler('https://checkout.stripe.com/example')));
});
test('order reference stays in credential storage; failures never echo authentication details',async()=>{
 const report={schema_version:'civicdataforge.buyer-fulfillment.v1',fulfillment_state:'SUCCEEDED',refund_state:'NONE',monitoring:{history:[{state:'DELIVERED'}]}};
 const helper=data=>({httpRequestWithAuthentication(type,q){assert.equal(type,'cdfReportApi');assert.equal(q.url,'https://civicdataforge.steellantern.com/api/fulfillment');assert.equal(q.disableFollowRedirect,true);return data}});
 assert.deepEqual(await run({operation:'history'},helper(report)),{history:report.monitoring.history});
 assert.deepEqual(await run({operation:'report'},helper(report)),report);
 for(const patch of [{refund_state:'REFUNDED'},{fulfillment_state:'PENDING_PAYMENT'}, {schema_version:'wrong'}])await assert.rejects(run({operation:'report'},helper({...report,...patch})));
 await assert.rejects(run({operation:'report'},{httpRequestWithAuthentication(){throw Error('private test value')}}),e=>!e.message.includes('private test value'));
});
test('rule history uses real response fields, not a fabricated change',async()=>{
 const r=await run({operation:'changes'},{httpRequest:()=>({cities:[{key:'denver'}],latest_changes:[]})});
 assert.equal(r.changes.length,0);
 await assert.rejects(run({operation:'changes'},{httpRequest:()=>({})}));
});
