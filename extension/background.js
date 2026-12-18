const hosts={xiaohongshu:'xiaohongshu.com',zhihu:'zhihu.com',bilibili:'bilibili.com'};
const methods=new Set(['checkAuth','syncComments','publishPost','replyComment']);
let ws, retry=1000, deadline=0, connecting=false;
function platform(url){try {const u=new URL(url);return u.protocol==='https:' && Object.keys(hosts).find(k=>u.hostname===hosts[k] || u.hostname.endsWith('.'+hosts[k]));}catch{return null;}}
async function tabs(){const {enabledTabs=[]}=await chrome.storage.session.get('enabledTabs'); return (await chrome.tabs.query({})).filter(t=>enabledTabs.some(e=>e.id===t.id && e.platform===platform(t.url)));}
async function call(t,method,params){return chrome.tabs.sendMessage(t.id,{kind:'platform',method,params});}
async function announce(s){
 const platforms=[];
 for(const t of await tabs()){try{const r=await call(t,'checkAuth',{});if(r.ok) platforms.push({...r.data,tabId:t.id,url:new URL(t.url).origin});}catch(e){console.warn('Tab unavailable:',e.message);}}
 let {clientId}=await chrome.storage.local.get('clientId');
 if(!clientId){clientId=crypto.randomUUID();await chrome.storage.local.set({clientId});}
 if(s.readyState===WebSocket.OPEN)s.send(JSON.stringify({type:'hello',clientId,platforms}));
}
async function connect(){
 if(connecting || ws || Date.now()<deadline)return;
 connecting=true;
 try{
 if(!(await tabs()).length)return;
 const s=new WebSocket('ws://127.0.0.1:4318/bridge');ws=s;
 s.onopen=()=>{retry=1000;announce(s).catch(e=>console.error(e));};
 s.onclose=()=>{ws=null;deadline=Date.now()+retry;setTimeout(()=>connect().catch(console.error),retry);retry=Math.min(60000,2*retry);};
 s.onerror=()=>s.close();
 s.onmessage=async e=>{
 let m;try{if(typeof e.data!=='string'||e.data.length>100000) throw Error('Invalid request size'); m=JSON.parse(e.data);}catch(err){console.warn(err.message);return;}
 if(m?.type!=='rpc_request'||typeof m.requestId!=='string'||m.requestId.length>160)return;
 let result;
 try{
 if(!methods.has(m.method)||!Object.hasOwn(hosts,m.platform))throw Error('Unsupported RPC.');
 const matches=(await tabs()).filter(t=>platform(t.url)===m.platform);
 if(matches.length!==1)throw Error('Enable exactly one tab for this platform.');
 result=await call(matches[0],m.method,m.params);
 if(typeof result?.ok!=='boolean')throw Error('Invalid content response.');
 }catch(err){result={ok:false,error:err.message};}
 if(s.readyState===WebSocket.OPEN)s.send(JSON.stringify({type:'rpc_response',requestId:m.requestId,...result}));
 };
 }finally{connecting=false;}
}
async function refresh(){if(!(await tabs()).length){ws?.close();return;}if(ws?.readyState===WebSocket.OPEN)await announce(ws);else await connect();}
chrome.runtime.onMessage.addListener((m,s,reply)=>{
 if(s.url!==chrome.runtime.getURL('popup.html'))return;
 (async()=>{
 const [t]=await chrome.tabs.query({active:true,currentWindow:true});
 const p=platform(t?.url); if(!p)throw Error('Open a supported platform tab.');
 let {enabledTabs=[]}=await chrome.storage.session.get('enabledTabs');
 if(m.kind==='toggle'){const old=enabledTabs.some(e=>e.id===t.id&&e.platform===p);enabledTabs=enabledTabs.filter(e=>e.id!==t.id&&e.platform!==p);if(!old)enabledTabs.push({id:t.id,platform:p});await chrome.storage.session.set({enabledTabs});await refresh();}
 reply({supported:true,enabled:enabledTabs.some(e=>e.id===t.id&&e.platform===p),connected:ws?.readyState===WebSocket.OPEN});
 })().catch(e=>reply({error:e.message}));return true;
});
chrome.tabs.onRemoved.addListener(async id=>{const {enabledTabs=[]}=await chrome.storage.session.get('enabledTabs');if(enabledTabs.some(e=>e.id===id)){await chrome.storage.session.set({enabledTabs:enabledTabs.filter(e=>e.id!==id)});await refresh();}});
chrome.tabs.onUpdated.addListener((id,changes)=>{if(changes.status==='complete')refresh().catch(console.error);});
chrome.alarms.create('bridge',{periodInMinutes:1});
chrome.alarms.onAlarm.addListener(al=>{if(al.name==='bridge')refresh().catch(console.error);});
connect().catch(console.error);
