import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildWorkflowActionEffectRequest,
  normalizeWorkflowActionEffectOutcome,
  validateWorkflowActionEffectTransition
} from '../src/crm-workflow-action-effect-contract.mjs';

const key='a'.repeat(64);

test('canonical request fingerprint is independent of object key order',()=>{
  const a=buildWorkflowActionEffectRequest({
    effectKey:key,stepId:'action-1',providerKey:'mail.provider',
    operationKey:'send_message',providerSupportsIdempotency:true,
    requestPayload:{subject:'Hello',to:'a@example.test'}
  });
  const b=buildWorkflowActionEffectRequest({
    effectKey:key,stepId:'action-1',providerKey:'mail.provider',
    operationKey:'send_message',providerSupportsIdempotency:true,
    requestPayload:{to:'a@example.test',subject:'Hello'}
  });
  assert.equal(a.requestFingerprint,b.requestFingerprint);
  assert.equal(a.providerIdempotencyKey,key);
});

test('request contract rejects unsupported identity and payload shapes',()=>{
  assert.throws(()=>buildWorkflowActionEffectRequest({}),e=>e.code==='invalid_action_effect_key');
  assert.throws(()=>buildWorkflowActionEffectRequest({
    effectKey:key,stepId:'action-1',providerKey:'Invalid Provider',
    operationKey:'send_message',providerSupportsIdempotency:true,requestPayload:{}
  }),e=>e.code==='invalid_action_effect_provider');
  assert.throws(()=>buildWorkflowActionEffectRequest({
    effectKey:key,stepId:'action-1',providerKey:'mail.provider',
    operationKey:'send_message',providerSupportsIdempotency:true,requestPayload:[]
  }),e=>e.code==='invalid_action_effect_payload');
});

test('state machine forbids blind retry from unknown and terminal states',()=>{
  assert.equal(validateWorkflowActionEffectTransition('prepared','dispatching').valid,true);
  assert.equal(validateWorkflowActionEffectTransition('dispatching','unknown').valid,true);
  assert.equal(validateWorkflowActionEffectTransition('unknown','dispatching').valid,false);
  assert.equal(validateWorkflowActionEffectTransition('succeeded','dispatching').valid,false);
  assert.equal(validateWorkflowActionEffectTransition('failed','dispatching').valid,false);
  assert.equal(validateWorkflowActionEffectTransition('unknown','prepared').requiresExplicitReconciliation,true);
});

test('outcome contract accepts unknown as a durable ambiguity',()=>{
  const value=normalizeWorkflowActionEffectOutcome({outcome:'unknown',errorCode:'provider_timeout'});
  assert.equal(value.outcome,'unknown');
  assert.equal(value.errorCode,'provider_timeout');
});

test('failed outcome requires a stable error code',()=>{
  assert.throws(()=>normalizeWorkflowActionEffectOutcome({outcome:'failed'}),e=>e.code==='invalid_action_effect_error_code');
});

test('provider response must be an object and stay within payload bound',()=>{
  assert.throws(()=>normalizeWorkflowActionEffectOutcome({outcome:'succeeded',responsePayload:[]}),e=>e.code==='invalid_action_effect_response');
  assert.throws(()=>normalizeWorkflowActionEffectOutcome({outcome:'succeeded',responsePayload:{data:'x'.repeat(33000)}}),e=>e.code==='action_effect_response_too_large');
});
