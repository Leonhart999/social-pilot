const btn=document.querySelector('#toggle'), statusEl=document.querySelector('#status');
async function update(kind){btn.disabled=true;try{const r=await chrome.runtime.sendMessage({kind});if(r.error)throw Error(r.error);statusEl.textContent=(r.enabled?'This tab is shared. ':'This tab is not shared. ')+(r.connected?'Bridge connected.':'Bridge offline.');btn.textContent=r.enabled?'Stop sharing':'Share this tab';btn.disabled=false;}catch(e){statusEl.textContent=e.message;}}
btn.onclick=()=>update('toggle');update('status');
