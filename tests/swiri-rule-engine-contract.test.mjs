import test from "node:test";
import assert from "node:assert/strict";

function contains(actual, expected) {
  if (expected === null || typeof expected !== "object") return actual === expected;
  if (Array.isArray(expected)) return Array.isArray(actual) && expected.every((v, i) => contains(actual[i], expected[i]));
  if (!actual || typeof actual !== "object" || Array.isArray(actual)) return false;
  return Object.entries(expected).every(([k, v]) => Object.hasOwn(actual, k) && contains(actual[k], v));
}
function matches(rule, event) {
  return event.event_type === rule.event_type &&
    (!rule.source_pattern || String(event.source).toLowerCase().includes(rule.source_pattern.toLowerCase())) &&
    contains(event.payload || {}, rule.match_conditions || {});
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

test("all 11 configured rule fixtures match their positive case", () => {
  for (const rule of rules) {
    const source = rule.source_pattern || "synthetic-source";
    const event = {event_type:rule.event_type,source,payload:rule.match_conditions};
    assert.equal(matches(rule,event),true,rule.rule_key);
  }
});
test("all 11 configured rule fixtures reject a negative case", () => {
  for (const rule of rules) {
    const payload = {...rule.match_conditions};
    const key = Object.keys(payload)[0];
    payload[key] = "__not_a_security_signal__";
    const event = {event_type:rule.event_type,source:rule.source_pattern || "synthetic-source",payload};
    assert.equal(matches(rule,event),false,rule.rule_key);
  }
});
test("ordinary GitHub push does not trigger security-specific rules", () => {
  const event = {event_type:"github.repository.activity",source:"generic-webhook",payload:{event_name:"push",action:"push",actor:"fixture"}};
  assert.equal(rules.filter(r=>matches(r,event)).length,0);
});
test("wrong event type and wrong source are rejected", () => {
  const rule = rules.find(r=>r.rule_key==="github-secret-scanning-alert");
  assert.equal(matches(rule,{event_type:"cloud.credential_use",source:"generic-webhook",payload:{event_name:"secret_scanning_alert"}}),false);
  assert.equal(matches(rule,{event_type:"github.repository.activity",source:"other-source",payload:{event_name:"secret_scanning_alert"}}),false);
});
test("nested matching requires all expected keys and values", () => {
  assert.equal(contains({security:{state:"alert",actor:"bot"}},{security:{state:"alert"}}),true);
  assert.equal(contains({security:{state:"ok",actor:"bot"}},{security:{state:"alert"}}),false);
  assert.equal(contains({security:null},{security:{state:"alert"}}),false);
});
