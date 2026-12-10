import test from "node:test";
import assert from "node:assert/strict";

function contains(actual, expected) {
  if (expected === null || typeof expected !== "object") return actual === expected;
  if (Array.isArray(expected)) return Array.isArray(actual) && expected.every((v, i) => contains(actual[i], v));
  if (!actual || typeof actual !== "object" || Array.isArray(actual)) return false;
  return Object.entries(expected).every(([k, v]) => Object.hasOwn(actual, k) && contains(actual[k], v));
}
function isMeaningfulCondition(value) {
  if (value === null || ["string", "number", "boolean"].includes(typeof value)) return true;
  if (Array.isArray(value)) return value.length > 0 && value.every(isMeaningfulCondition);
  if (typeof value === "object") return Object.keys(value).length > 0 && Object.values(value).every(isMeaningfulCondition);
  return false;
}
function negateFixture(expected) {
  if (Array.isArray(expected)) return ["__swiri_negative_fixture__"];
  if (expected && typeof expected === "object") {
    const out = {...expected}, key = Object.keys(out)[0];
    if (key === undefined) return {__swiri_negative_fixture__: true};
    out[key] = negateFixture(out[key]);
    return out;
  }
  return "__swiri_negative_fixture__";
}
function matches(rule, event) {
  return event.event_type === rule.event_type &&
    (!rule.source_pattern || String(event.source || "").toLowerCase().includes(rule.source_pattern.toLowerCase())) &&
    contains(event.payload || {}, rule.match_conditions || {});
}
function isSyntheticEvent(event) {
  const p = event?.payload || {};
  const marked = [p.__swiri_test,p.swiri_test,p.synthetic,p.test_mode,p.is_synthetic,p.test_event].some(v => v === true || v === 1 || String(v).toLowerCase() === "true" || v === "1");
  return marked || ["synthetic","test","fixture"].includes(String(p.evidence_class || "").toLowerCase()) ||
    String(event?.source || "").toLowerCase().startsWith("swiri-test:");
}
function conditionLeaves(value,prefix="") {
  if (value && typeof value === "object" && !Array.isArray(value))
    return Object.entries(value).flatMap(([key,v])=>conditionLeaves(v,prefix?prefix+"."+key:key));
  return prefix ? [prefix] : [];
}
function readPath(value,path) {
  let current=value;
  for (const part of path.split(".")) {
    if (!current || typeof current !== "object" || !Object.hasOwn(current,part)) return {exists:false};
    current=current[part];
  }
  return {exists:true,value:current};
}
function diagnose(rule,events) {
  const typed=events.filter(e=>e.event_type===rule.event_type);
  const accepted=typed.filter(e=>!rule.source_pattern||String(e.source||"").toLowerCase().includes(rule.source_pattern.toLowerCase()));
  const matched=accepted.filter(e=>matches(rule,e));
  const paths=conditionLeaves(rule.match_conditions);
  const missing=paths.filter(path=>accepted.some(e=>!readPath(e.payload||{},path).exists));
  const mismatched=paths.filter(path=>accepted.some(e=>{const a=readPath(e.payload||{},path),x=readPath(rule.match_conditions,path);return a.exists&&!contains(a.value,x.value);}));
  return {type_events:typed.length,source_mismatch_events:typed.length-accepted.length,sample_events:accepted.length,matched_events:matched.length,missing,mismatched,diagnostic:!typed.length?"no_event_type_sample":!accepted.length?"source_pattern_mismatch":matched.length?"observed_match":missing.length?"payload_field_missing":"payload_value_mismatch"};
}

const rules = [
  ["ai-prompt-injection","ai.prompt_injection",null,{risk_indicator:"suspicious"}],
  ["cloud-credential-abuse","cloud.credential_use",null,{risk_indicator:"suspicious"}],
  ["github-branch-deleted","github.repository.activity","generic-webhook",{event_name:"delete"}],
  ["github-code-scanning-alert","github.repository.activity","generic-webhook",{event_name:"code_scanning_alert"}],
  ["github-repository-made-public","github.repository.activity","generic-webhook",{event_name:"public"}],
  ["github-repository-vulnerability-alert","github.repository.activity","generic-webhook",{event_name:"repository_vulnerability_alert"}],
  ["github-secret-scanning-alert","github.repository.activity","generic-webhook",{event_name:"secret_scanning_alert"}],
  ["identity-anomaly","identity.anomaly",null,{risk_indicator:"suspicious"}],
  ["privilege-escalation","privilege.escalation",null,{risk_indicator:"suspicious"}],
  ["ransomware-behavior","endpoint.ransomware_indicator",null,{risk_indicator:"suspicious"}],
  ["software-supply-chain","supply_chain.package_alert",null,{risk_indicator:"suspicious"}]
].map(([rule_key,event_type,source_pattern,match_conditions])=>({rule_key,event_type,source_pattern,match_conditions}));

test("all 11 configured rules pass positive and negative fixtures", () => {
  for (const rule of rules) {
    const event = {event_type:rule.event_type,source:rule.source_pattern || "synthetic-source",payload:rule.match_conditions};
    assert.equal(isMeaningfulCondition(rule.match_conditions),true,rule.rule_key+" meaningful condition");
    assert.equal(matches(rule,event),true,rule.rule_key+" positive");
    assert.equal(matches(rule,{...event,payload:negateFixture(rule.match_conditions)}),false,rule.rule_key+" negative");
    assert.equal(matches(rule,{...event,event_type:"wrong.event.type"}),false,rule.rule_key+" event type");
    if (rule.source_pattern) assert.equal(matches(rule,{...event,source:"unrelated-source"}),false,rule.rule_key+" source");
  }
});
test("ordinary GitHub push does not trigger security-specific rules", () => {
  const event = {event_type:"github.repository.activity",source:"generic-webhook",payload:{event_name:"push",action:"push",actor:"fixture"}};
  assert.equal(rules.filter(r=>matches(r,event)).length,0);
});
test("synthetic fixtures are excluded from real evidence coverage", () => {
  assert.equal(isSyntheticEvent({source:"swiri-test:rule",payload:{}}),true);
  assert.equal(isSyntheticEvent({source:"generic-webhook",payload:{synthetic:true}}),true);
  assert.equal(isSyntheticEvent({source:"generic-webhook",payload:{evidence_class:"synthetic"}}),true);
  assert.equal(isSyntheticEvent({source:"generic-webhook",payload:{is_synthetic:"true"}}),true);
  assert.equal(isSyntheticEvent({source:"generic-webhook",payload:{test_event:1}}),true);
  assert.equal(isSyntheticEvent({source:"generic-webhook",payload:{event_name:"push",actor:"real-user"}}),false);
});
test("empty or vacuous rule conditions are rejected", () => {
  assert.equal(isMeaningfulCondition({}),false);
  assert.equal(isMeaningfulCondition({signal:[]}),false);
  assert.equal(isMeaningfulCondition({security:{}}),false);
  assert.equal(isMeaningfulCondition({security:{state:"alert"}}),true);
});
test("nested matching requires expected keys and values", () => {
  assert.equal(contains({security:{state:"alert",actor:"bot"}},{security:{state:"alert"}}),true);
  assert.equal(contains({security:{state:"ok",actor:"bot"}},{security:{state:"alert"}}),false);
  assert.equal(contains({security:null},{security:{state:"alert"}}),false);
});

test("3.6.1 diagnostics distinguish source mismatch from payload gaps",()=>{
 const rule={event_type:"github.repository.activity",source_pattern:"generic-webhook",match_conditions:{event_name:"secret_scanning_alert"}};
 const source=diagnose(rule,[{event_type:rule.event_type,source:"github-app",payload:{event_name:"secret_scanning_alert"}}]);
 assert.equal(source.diagnostic,"source_pattern_mismatch");
 assert.equal(source.source_mismatch_events,1);
 const missing=diagnose(rule,[{event_type:rule.event_type,source:"generic-webhook",payload:{action:"secret_scanning_alert"}}]);
 assert.equal(missing.diagnostic,"payload_field_missing");
 assert.deepEqual(missing.missing,["event_name"]);
 const mismatch=diagnose(rule,[{event_type:rule.event_type,source:"generic-webhook",payload:{event_name:"push"}}]);
 assert.equal(mismatch.diagnostic,"payload_value_mismatch");
 assert.deepEqual(mismatch.mismatched,["event_name"]);
 const match=diagnose(rule,[{event_type:rule.event_type,source:"generic-webhook",payload:{event_name:"secret_scanning_alert"}}]);
 assert.equal(match.diagnostic,"observed_match");
});
