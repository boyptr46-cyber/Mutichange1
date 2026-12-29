const $=id=>document.getElementById(id);
chrome.storage.local.get(['list','idx','password'],d=>{if(d.list)$('list').value=d.list;if(d.password)$('password').value=d.password;$('status').textContent='Baris berikutnya: '+((d.idx||0)+1);});
$('fill').onclick=async()=>{
 const lines=$('list').value.split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
 if(!lines.length)return alert('Paste list dulu');
 const {idx=0}=await chrome.storage.local.get('idx');
 const line=lines[idx%lines.length];
 const [firstName,lastName,email]=line.split(',').map(s=>(s||'').trim());
 await chrome.storage.local.set({list:$('list').value,idx:idx+1});
 const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
 await chrome.scripting.executeScript({target:{tabId:tab.id},args:[firstName,lastName,email],func:(firstName,lastName,email)=>{
   const set=(sel,val)=>{const el=document.querySelector(sel);if(el&&val){el.focus();el.value=val;el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));}};
   const human=[...document.querySelectorAll('*')].find(e=>e.textContent.trim()==='Verify you are human');
   if(human)human.click();
   setTimeout(()=>{
     set("input[placeholder*='first name' i],input[placeholder*='Nama depan' i],input[name*='first' i]",firstName);
     set("input[placeholder*='last name' i],input[placeholder*='Nama belakang' i],input[name*='last' i]",lastName);
     set("input[type='email'],input[placeholder*='email' i]",email);
     const btn=[...document.querySelectorAll('button')].find(b=>/continue|lanjutkan/i.test(b.textContent));
     if(btn)setTimeout(()=>btn.click(),500);
   },human?3500:300);
 }});
 $('status').textContent='Mengisi baris '+(idx+1)+': '+email;
};

$('fillPassword').onclick=async()=>{
 const password=$('password').value;
 if(!password)return alert('Isi password dulu');
 await chrome.storage.local.set({password});
 const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
 await chrome.scripting.executeScript({target:{tabId:tab.id},args:[password],func:(password)=>{
   document.querySelectorAll("input[type='password']").forEach(el=>{el.focus();el.value=password;el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));});
   const btn=[...document.querySelectorAll('button')].find(b=>/^(continue|lanjutkan|lanjut|ok)$/i.test(b.textContent.trim()));
   if(btn)setTimeout(()=>btn.click(),500);
 }});
 $('status').textContent='Password terisi, Continue terklik otomatis.';
};

$('openRunway').onclick=()=>chrome.tabs.create({url:'https://app.runwayml.com/signup'});

$('otp').onclick=async()=>{
 const tabs=await chrome.tabs.query({});
 const gmail=tabs.find(t=>t.url&&t.url.includes('mail.google.com'));
 if(!gmail)return alert('Buka tab Gmail dulu, buka email OTP-nya');
 const [{result}]=await chrome.scripting.executeScript({target:{tabId:gmail.id},func:()=>{
   const text=document.body.innerText;
   const m=text.match(/\b\d{6}\b/)||text.match(/\b\d{4,8}\b/);
   return m?m[0]:null;
 }});
 if(!result)return alert('OTP tidak ketemu di tab Gmail');
 await navigator.clipboard.writeText(result).catch(()=>{});
 const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
 if(tab&&tab.id!==gmail.id){
   await chrome.scripting.executeScript({target:{tabId:tab.id},args:[result],func:(otp)=>{
     const el=document.querySelector("input[autocomplete='one-time-code'],input[name*='otp' i],input[name*='code' i],input[placeholder*='code' i],input[placeholder*='kode' i]");
     if(el){el.focus();el.value=otp;el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));}
     const btn=[...document.querySelectorAll('button')].find(b=>/^(continue|lanjutkan|lanjut|ok|verify|verifikasi)$/i.test(b.textContent.trim()));
     if(btn)setTimeout(()=>btn.click(),600);
   }});
 }
 $('status').textContent='OTP ketemu: '+result+' (tersalin, terisi & lanjut)';
};
