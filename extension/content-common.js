function installPlatform(cfg) {
  const visible = el => el && el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden';
  const one = sel => Array.from(document.querySelectorAll(sel)).find(visible);
  function auth() {
    const profile = one(cfg.profile);
    return {platform:cfg.platform, loggedIn:!!profile, handle:profile?.textContent.trim().slice(0,80) || null};
  }
  chrome.runtime.onMessage.addListener((m,s,reply)=>{
    if(s.id!==chrome.runtime.id || !m || m.kind!=='platform') return;
    try {
      const info=auth();
      if(m.method==='checkAuth') return void reply({ok:true,data:info});
      if(!info.loggedIn || one("iframe[src*='captcha' i], [class*='captcha' i]")) return void reply({ok:true,data:{humanHandoffRequired:true,reason:"Check login or verification in the tab."}});
      if(m.method==='syncComments') {
        const comments=Array.from(document.querySelectorAll(cfg.comments)).filter(visible).slice(0,100).map(el=>({text:el.innerText.trim().slice(0,2000)})).filter(x=>x.text);
        return void reply({ok:true,data:{comments,humanHandoffRequired:!comments.length}});
      }
      if(!['publishPost','replyComment'].includes(m.method)) throw Error('Unsupported method.');
      const el=document.activeElement, body=m.params?.text ?? m.params?.content ?? m.params?.body;
      if(typeof body!=='string' || !body.trim() || body.length>20000) throw Error('Expected a nonempty draft of up to 20000 characters.');
      const editable=el && (el instanceof HTMLTextAreaElement || el.getAttribute('contenteditable')==='true');
      let drafted=false;
      if(document.hasFocus() && editable && visible(el) && !el.closest('[role=search]') && !(el.value || el.textContent).trim() && !el.readOnly && !el.disabled){
        if(el instanceof HTMLTextAreaElement) Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set.call(el,body);
        else el.textContent=body;
        el.dispatchEvent(new Event('input',{bubbles:true})); drafted=true;
      }
      reply({ok:true,data:{drafted,humanHandoffRequired:true,reason:drafted?'Review and submit manually.':'Focus an empty composer and retry.'}});
    } catch(e){ reply({ok:false,error:String(e.message)}); }
  });
}