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
