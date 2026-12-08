import {roles} from './cases.js';
import {endpoint} from './settings.js';
const game=document.querySelector('#game'),save=document.querySelector('#save');
const key=new URLSearchParams(location.hash.slice(1)).get('class')||'';
const live=Boolean(endpoint&&/^[a-f0-9]{48}$/.test(key));
let id='',student=null, pending=[],saving=false, seq=0, view='home', role=null, qi=0, depth=0, picked=-1,draft='',done=new Set(),miss=new Set(), attempts=0,first=0,mode='decision',review=[],treasures=new Set(),answers=[],scores={判斷:[0,0],寶藏詞:[0,0],追問與目的:[0,0]},focus=true, fatal=false;
const E=(tag,t,p,k)=>{const x=document.createElement(tag);if(t)x.textContent=t;if(k)x.className=k;if(p)p.append(x);return x};
const B=(p,t,fn,k='secondary')=>{const x=E('button',t,p,k);x.type='button';x.addEventListener('click',fn);return x};
const status=(t)=>{if(save.textContent!==t)save.textContent=t};
function log(kind,details={}){if(!id||!live)return;pending.push({n:++seq,kind,role:role?.id||'',topic:role?.cases[qi]?.topic||'',depth:depth+1,...details});void flush();}
async function upload(events,keepalive=false){
 const r=await fetch(endpoint+'/api/log',{method:'POST',credentials:'omit',redirect:'error',headers:{'Content-Type':'application/json'},body:JSON.stringify({key,id,student,events}),keepalive,signal:keepalive?undefined:AbortSignal.timeout(9000)});
 if(!r.ok){const e=new Error('save');e.permanent=[400,403,409,413,422].includes(r.status);throw e}
}
async function flush(){
 if(!live||!id||saving||fatal||!pending.length)return;
 saving=true;status('正在自動儲存…');
 try{while(pending.length){const chunk=pending.slice(0,12);await upload(chunk);pending.splice(0,chunk.length)}status('紀錄已自動儲存。')}
 catch(e){fatal=e.permanent;status(fatal?'這個班級連結目前不能收件。尚未儲存，請告訴老師。':'尚有紀錄未儲存。請先不要關閉頁面，連線恢復後會再試。')}
 finally{saving=false}
}
setInterval(()=>{if(pending.length&&!saving)void flush()},3000);
window.addEventListener('online',()=>void flush());
window.addEventListener('pagehide',()=>{if(live&&id&&pending.length)void upload(pending.slice(0,25),true).catch(()=>{})});
function recordResult(kind,choice,ok,extra={}){const k=[role.id,qi,depth,kind].join(':');if(ok){attempts++;scores[kind][1]++;if(!miss.has(k)){first++;scores[kind][0]++}}else miss.add(k);log(kind,{choice,ok,...extra})}
function advance(){qi++;depth=0;picked=-1;draft='';mode='decision';if(qi>=role.cases.length){done.add(role.id);log('角色完成');role=null;view='hub'}else expose();render()}
function expose(){const c=role.cases[qi];log('角色問答',{question:c.ask,response:c.rounds?.[0].say||c.say})}
function select(r){role=r;qi=0;depth=0;picked=-1;draft='';mode='decision';view='interview';log('選擇角色',{choice:r.name});expose();render()}
function start(s,initial){student=s;id=crypto.randomUUID();log('開始場次');initial?select(initial):(view='hub',render())}
function cards(parent,callback,home=false){
 const grid=E('div','',parent,'role-grid');roles.forEach(r=>{const b=B(grid,'',()=>callback(r),'role-card');E('strong',r.icon+' '+r.name,b);E('span',!home&&done.has(r.id)?'✓ 已完成':r.angle,b);if(!home&&done.has(r.id))b.disabled=true});return grid
}
function render(){
 game.replaceChildren();const panel=E('section','',game,'panel');let h;const H=t=>{h=E('h2',t,panel);h.tabIndex=-1};
 const quote=t=>E('p',t,panel,'speech');
 if(view==='home'){
  status(live?'課堂模式：開始後會逐筆存給老師，同學看不到你的紀錄。':'試玩模式：不會上傳資料，請勿輸入真實姓名。');
  H('訪談任務');const steps=E('ol','',panel,'flow');['要不要追問？','找出寶藏詞','問出好問題'].forEach(t=>E('li',t,steps));E('p','從你選的受訪者開始。四位都訪完後，把不同角度的線索帶回小組。',panel);
  E('h3','先選一位受訪者',panel);let initial=null;const grid=cards(panel,r=>{initial=r;[...grid.children].forEach((x,i)=>x.setAttribute('aria-pressed',String(roles[i]===r)));hint.textContent='已選擇 '+r.name},true);
  [...grid.children].forEach(x=>x.setAttribute('aria-pressed','false'));
  const f=E('form','',panel), fields=E('div','',f,'identity');
  const entry=(name,id,label)=>{const holder=E('div','',fields), l=E('label',label,holder);l.htmlFor=id;const x=E('input','',holder);Object.assign(x,{id,name,type:'text',required:true,maxLength:id==='name'?24:2,autocomplete:'off'});if(id!=='name'){x.inputMode='numeric';x.pattern='[0-9]{1,2}'}return x};
  const cls=entry('class','class','六年幾班'), seat=entry('seat','seat','座號'),name=entry('name','name','姓名');
  if(!live){cls.value='1';seat.value='1';name.value='示範同學';fields.disabled=true;[cls,seat,name].forEach(x=>{x.readOnly=true;x.setAttribute('aria-readonly','true')})}
  const hint=E('p','',f,'feedback');hint.setAttribute('role','status');
  const b=E('button','開始訪談',f,'primary');b.type='submit';
  f.onsubmit=e=>{e.preventDefault();if(!initial){hint.textContent='請先選一位受訪者。';grid.firstChild.focus();return}if(!name.value.trim()||Number(cls.value)<1||Number(seat.value)<1){hint.textContent='請填有效的班級、座號與姓名。';return}start({cls:cls.value,seat:seat.value,name:name.value.trim()},initial)};
 }else if(view==='hub'){
  H('還想問誰？');E('p','已完成 '+done.size+' ／ 4 位受訪者。',panel);cards(panel,select);
  if(done.size===4)B(panel,'整理四個角色的線索',()=>{view='report';render()},'primary');
 }else if(view==='report'){
  H('把線索帶回小組');E('p','第一次選對 '+first+' ／ '+attempts+' 個步驟。寫下的目的保留給老師看，不由遊戲打分。',panel);
  const weighted=[['判斷',30],['寶藏詞',30],['追問與目的',40]];
  const score=weighted.reduce((total,[k,w])=>total+w*scores[k][0]/(scores[k][1]||1),0);
  E('p','訪談評分 '+Math.round(score)+'／100（判斷 30%、線索 30%、追問 40%）',panel,'win');
  const vault=E('details','',panel);E('summary','寶藏詞收集簿（'+treasures.size+'）',vault);
  for(const word of treasures)E('p',word,vault);
  const my=E('details','',panel);E('summary','回顧我的追問與目的',my);
  for(const entry of answers){E('p',entry.question,my);E('blockquote',entry.purpose,my)}
  for(const rec of review){const list=E('div','',panel);E('h3',rec.who+'｜'+rec.topic,list);E('p',rec.text,list)}
  const l=E('label','兩位角色的說法哪裡不一樣？你還想查證什麼？',panel);l.htmlFor='final';
  const t=E('textarea','',panel);t.id='final';t.maxLength=320;const b=B(panel,'完成訪談',()=>{if(!t.value.trim()){t.focus();return}log('總結',{purpose:t.value.trim()});log('完成場次');view='finish';render()},'primary');
  t.addEventListener('change',()=>{if(t.value.trim())log('總結草稿',{purpose:t.value.trim()})});
 }else if(view==='finish'){
  H('訪談結束');E('p',live?'不用另外交作業。離開前請確認上方顯示「紀錄已自動儲存」。':'你已完成試玩，沒有上傳資料。',panel);
 }else{
  const q=role.cases[qi],r=q.rounds?.[depth];
  E('p',role.icon+' '+role.name+'　·　第 '+(qi+1)+' 題／'+role.cases.length,panel,'eyebrow');
  const f=E('p','',null,'feedback');f.setAttribute('role','status');let say;
  if(mode==='decision'){
   H('這句話還可以追問嗎？');E('p','你問：'+q.ask,panel);quote(q.rounds?.[0].say||q.say);panel.append(f);
   for(const [yes,t] of [[true,'有線索，繼續追問'],[false,'資訊夠了，先記下']])B(panel,t,()=>{const ok=yes===Boolean(q.rounds);recordResult('判斷',t,ok);if(!ok){f.textContent=yes?'這段已把原因或實際情況說清楚，可先記下。':'這段還缺原因或具體情況，再找找可以追問的詞。';return}mode=yes?'word':'clue';render()},yes?'primary':'secondary');
  }else if(mode==='word'){
   H('找出寶藏詞');quote(r.say);panel.append(f);const p=E('div','',panel,'wordbank');
   r.words.forEach((x,i)=>B(p,x,()=>{recordResult('寶藏詞',x,i===r.key);if(i!==r.key){f.textContent='哪個詞最能讓你問出還沒說清楚的事情？';return}treasures.add(x);mode='ask';render()},'word'));
  }else if(mode==='ask'){
   H(depth?'再問一層':'你要怎麼追問？');quote(r.say);const p=E('div','',panel,'choices');
   const opts=r.options.map((text,i)=>B(p,text,()=>{picked=i;opts.forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));log('選擇追問',{question:text});f.textContent=''},'option'));
   opts.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===picked)));
   const l=E('label','我想用這個問題知道什麼？',panel);l.htmlFor='purpose';const t=E('textarea','',panel);t.id='purpose';t.maxLength=220;t.value=draft;
   let timer=0,last=draft;function saveDraft(){clearTimeout(timer);if(draft!==last){last=draft;log('目的草稿',{question:picked<0?'':r.options[picked],purpose:draft})}}
   t.addEventListener('input',()=>{draft=t.value;clearTimeout(timer);timer=setTimeout(saveDraft,850)});t.addEventListener('blur',saveDraft);
   const hide=()=>saveDraft(); window.addEventListener('pagehide',hide,{capture:true,once:true});
   panel.append(f);B(panel,'接著問',()=>{saveDraft();if(picked<0||!draft.trim()){f.textContent='先選一個問題，並用一句話寫下目的。';return}let ok=picked===r.correct;recordResult('追問與目的',r.options[picked],ok,{question:r.options[picked],purpose:draft.trim()});if(!ok){f.textContent='先不要猜結論。選一個能把受訪者的原因或經過問清楚的問題。';return}
   window.removeEventListener('pagehide',hide,true);answers.push({question:r.options[picked],purpose:draft.trim()});
   say=depth===0?q.rounds[1].say:q.clue;log('角色問答',{question:r.options[picked],response:say});mode=depth===0?'bridge':'clue';render()},'primary');
  }else if(mode==='bridge'){
   H('受訪者這樣說');quote(q.rounds[1].say);B(panel,'找下一個線索',()=>{depth=1;picked=-1;draft='';mode='word';render()},'primary');
  }else if(mode==='clue'){
   H('把這題的線索記起來');quote(q.clue);E('p',q.takeaway,panel,'win');B(panel,qi+1===role.cases.length?'完成這位受訪者':'下一題',()=>{review.push({who:role.name,topic:q.topic,text:q.takeaway});advance()},'primary');
  }
 }
 if(focus&&h)h.focus();focus=true;
}
focus=false;render();
