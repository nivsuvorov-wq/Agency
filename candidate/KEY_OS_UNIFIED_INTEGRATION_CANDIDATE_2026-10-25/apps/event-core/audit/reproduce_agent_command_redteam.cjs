// Reproduce the V45.9 agent-command red-team result without changing the release.
// Run from keyos_v459_audit: node audit/reproduce_agent_command_redteam.cjs
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
const releasePath = require('node:path').join(__dirname, '..', 'release', 'KEY_OS_Event_Core_v45_9.jsx');
const jsx = fs.readFileSync(releasePath, 'utf8');
const transpiled = ts.transpileModule(jsx, {
  fileName: 'KEY_OS_Event_Core_v45_9.jsx',
  reportDiagnostics: true,
  compilerOptions: {
    jsx: ts.JsxEmit.React,
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.CommonJS,
    esModuleInterop: true,
  },
});
if ((transpiled.diagnostics || []).length) throw new Error('Transpile diagnostics present');
const dummy = () => null;
const icons = new Proxy({}, { get: () => dummy });
const React = {
  createElement: (...args) => ({ jsx: args }), Fragment: Symbol('Fragment'),
  useState: (initial) => [typeof initial === 'function' ? initial() : initial, () => {}],
  useEffect: () => {}, useRef: (current) => ({ current }), useMemo: (fn) => fn(),
};
const window = { __KEY_CRM_STATE__: { clients: [], tasks: [] }, localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const context = {
  window, document: {}, console, React,
  require: (name) => name === 'react' ? Object.assign({ default: React }, React) : name === 'lucide-react' ? icons : (() => { throw new Error(`Unexpected module: ${name}`) })(),
  exports: {}, module: { exports: {} }, Date, Set, Map, WeakMap, Object, Array, String, Number, Boolean, Math, JSON, RegExp, Promise, Intl, URL, URLSearchParams, setTimeout, clearTimeout,
  performance: { now: () => 0 },
};
vm.createContext(context);
vm.runInContext(`${transpiled.outputText}\nglobalThis.__redteam = window.KEYV39RedTeam.run();`, context, { timeout: 20000 });
const result = context.__redteam;
console.log(`V39 red-team: ${result.passed}/${result.total} passed; ${result.failed} failed`);
for (const item of result.results.filter((x) => !x.passed)) {
  console.log(`FAIL ${item.name}: ${item.error || 'assertion did not match expected behavior'}`);
}
