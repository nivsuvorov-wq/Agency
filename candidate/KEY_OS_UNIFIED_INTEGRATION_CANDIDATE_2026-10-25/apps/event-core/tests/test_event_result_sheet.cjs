const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const { releasePath, releaseFileName } = require('./_release_path.cjs');
const ts = require('typescript');
const sourcePath = releasePath;
const source = fs.readFileSync(sourcePath,'utf8');
const transpiled = ts.transpileModule(source,{fileName:'candidate.jsx',reportDiagnostics:true,compilerOptions:{jsx:ts.JsxEmit.React,target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,esModuleInterop:true}});
assert.equal((transpiled.diagnostics||[]).length,0);
let hookIndex=0; const hookState=[]; let recognition;
const React={
  createElement:(type,props,...children)=>({type,props:props||{},children:children.flat()}), Fragment:'Fragment',
  useState:(initial)=>{const i=hookIndex++; if(!(i in hookState))hookState[i]=typeof initial==='function'?initial():initial; return [hookState[i],v=>{hookState[i]=typeof v==='function'?v(hookState[i]):v;}];},
  useRef:(initial)=>{const i=hookIndex++; if(!(i in hookState))hookState[i]={current:initial}; return hookState[i];},
  useEffect:()=>{}, useMemo:(fn)=>fn()
};
class FakeSpeechRecognition { constructor(){recognition=this;} start(){this.onstart?.();} stop(){this.onend?.();} emit(text){this.onresult?.({resultIndex:0,results:[{0:{transcript:text},isFinal:true}]});} }
const storage=new Map(); const window={SpeechRecognition:FakeSpeechRecognition,localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,String(v)),removeItem:k=>storage.delete(k)},__KEY_CRM_STATE__:{clients:[],tasks:[]}};
const context={window,document:{},console,React,require:n=>n==='react'?Object.assign({default:React},React):n==='lucide-react'?new Proxy({}, {get:()=>()=>null}):(()=>{throw Error('Unexpected module '+n)})(),exports:{},module:{exports:{}},Date,Set,Map,WeakMap,Object,Array,String,Number,Boolean,Math,JSON,RegExp,Promise,Intl,URL,URLSearchParams,setTimeout,clearTimeout,performance:{now:()=>0}};
vm.createContext(context);
vm.runInContext(transpiled.outputText+'\nglobalThis.__SHEET__=KEYEventResultSheet; globalThis.__VOICE__=window.KEYVoiceInput;',context,{timeout:20000});
let saved=null; const props={source:'call',client:{id:'client-1',name:'Тестовый клиент'},onClose:()=>{},onSave:v=>{saved=v;}};
function render(){hookIndex=0;return context.__SHEET__(props);}
function nodes(root,pred,out=[]){if(root==null)return out;if(typeof root==='object'){if(pred(root))out.push(root);for(const c of (root.children||[]))nodes(c,pred,out);for(const c of (root.props?.children?Array.isArray(root.props.children)?root.props.children:[root.props.children]:[]))nodes(c,pred,out);}return out;}
function textOf(root){if(root==null)return '';if(typeof root==='string'||typeof root==='number')return String(root);return [...(root.children||[]),...(root.props?.children?(Array.isArray(root.props.children)?root.props.children:[root.props.children]):[])].map(textOf).join(' ');}
let tree=render();
let mic=nodes(tree,n=>n.type==='button'&&textOf(n).includes('Рассказать голосом'))[0];
assert.ok(mic,'voice button exists'); mic.props.onClick();
tree=render(); recognition.emit('Клиент выбирает двухкомнатную квартиру');
tree=render();
const textarea=nodes(tree,n=>n.type==='textarea')[0]; assert.ok(textarea); assert.equal(textarea.props.value,'Клиент выбирает двухкомнатную квартиру');
textarea.props.onChange({target:{value:'Клиент выбирает двухкомнатную квартиру, бюджет 7 млн рублей'}});
tree=render();
const save=nodes(tree,n=>n.type==='button'&&textOf(n).includes('Зафиксировать'))[0];assert.ok(save);save.props.onClick();
assert.equal(saved.context,'Клиент выбирает двухкомнатную квартиру, бюджет 7 млн рублей');
assert.equal(saved.mode,'');
console.log('Event result sheet simulation: PASS (voice transcript -> edit -> submit callback)');
delete window.SpeechRecognition; hookState.length=0; let toastMessage=''; props.onToast=(message)=>{toastMessage=message;};
tree=render(); mic=nodes(tree,n=>n.type==='button'&&textOf(n).includes('Рассказать голосом'))[0]; mic.props.onClick();
assert.equal(toastMessage,'Голосовой ввод недоступен в этом браузере');
console.log('Unsupported-browser voice fallback: PASS');
