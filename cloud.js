(() => {
 'use strict';
 const DATA_KEY='preppilot_data_v1', CFG_KEY='preppilot_supabase_config_v1', $=s=>document.querySelector(s);
 let client=null,user=null,syncTimer=null,ready=false,localOnly=false;
 const config=()=>{try{return JSON.parse(localStorage.getItem(CFG_KEY)||'null')}catch{return null}};
 const status=(s)=>{if($('#cloudStatus'))$('#cloudStatus').textContent=s;if($('#authFeedback'))$('#authFeedback').textContent=s};
 const gate=(show)=>$('#authGate')?.classList.toggle('hidden',!show);
 const getLocal=()=>{try{return JSON.parse(localStorage.getItem(DATA_KEY)||'{}')}catch{return {}}};
 // Supabase JSONB may return object keys in a different order. Compare values, not raw JSON strings.
 const stableValue=value=>{if(Array.isArray(value))return value.map(stableValue);if(value&&typeof value==='object'){const out={};Object.keys(value).sort().forEach(k=>{out[k]=stableValue(value[k])});return out;}return value;};
 const sameJson=(a,b)=>JSON.stringify(stableValue(a))===JSON.stringify(stableValue(b));
 const getCloudPayload=()=>{let p={...getLocal()};try{p._pomodoro=JSON.parse(localStorage.getItem('preppilot_pomodoro_v1')||'{"sessions":[]}')}catch{p._pomodoro={sessions:[]}}try{p._advanced=JSON.parse(localStorage.getItem('preppilot_advanced_v3')||'null')||{settings:{reminderLeadDays:[14,7,3,1,0],browserNotifications:false},notificationHistory:[]}}catch{p._advanced={settings:{reminderLeadDays:[14,7,3,1,0],browserNotifications:false},notificationHistory:[]}}return p};
 let cloudLoadInProgress=false;
 async function activateSession(session){
  if(!session?.user)return;
  if(user?.id===session.user.id&&(ready||cloudLoadInProgress))return;
  user=session.user;
  gate(false);
  cloudLoadInProgress=true;
  try{await loadCloud()}finally{cloudLoadInProgress=false}
 }
 const boot=async()=>{
  // Keep the page unobstructed while Supabase restores the persisted session.
  gate(false);
  const c=config();
  if(!c?.url||!c?.key||!window.supabase?.createClient){gate(true);return}
  client=window.supabase.createClient(c.url,c.key);
  if($('#sbUrl'))$('#sbUrl').value=c.url;
  if($('#sbKey'))$('#sbKey').value=c.key;
  // Subscribe without awaiting Supabase requests inside the auth callback.
  client.auth.onAuthStateChange((event,session)=>{
   if(event==='SIGNED_OUT'){user=null;ready=false;cloudLoadInProgress=false;gate(true)}
   else if(event==='SIGNED_IN'&&session?.user){setTimeout(()=>activateSession(session),0)}
  });
  const {data,error}=await client.auth.getSession();
  if(error){status('Could not restore sign-in session: '+error.message);gate(true);return}
  if(data?.session)await activateSession(data.session);else gate(true);
 };
 async function loadCloud(){
  if(!client||!user)return;
  status('Loading your private account…');
  const {data,error}=await client.from('user_data').select('payload').eq('user_id',user.id).maybeSingle();
  if(error){ready=false;status('Database permission/setup error: '+error.message+' Run supabase-permissions-fix.sql in the Supabase SQL Editor.');return}
  let changed=false;
  if(data?.payload){
   const cloudPayload={...data.payload};
   const cloudPomo=cloudPayload._pomodoro;delete cloudPayload._pomodoro;
   const advanced=cloudPayload._advanced;delete cloudPayload._advanced;
   const localPayload=getLocal();
   // Preserve local Pomodoro-derived Study Log rows when the cloud copy predates
   // the timer-to-study bridge. These rows are merged by their stable session ID.
   const cloudStudy=Array.isArray(cloudPayload.study)?cloudPayload.study:[];
   const localStudy=Array.isArray(localPayload.study)?localPayload.study:[];
   const studyIds=new Set(cloudStudy.flatMap(r=>[r.sourcePomodoroSessionId,r.id,r.id?.startsWith('pomo-')?r.id.slice(5):null]).filter(Boolean));
   localStudy.filter(r=>r.source==='Pomodoro'||r.sourcePomodoroSessionId).forEach(r=>{const id=r.sourcePomodoroSessionId||r.id;if(id&&!studyIds.has(id)&&!studyIds.has(r.id)){cloudStudy.push(r);studyIds.add(id);studyIds.add(r.id)}});
   cloudPayload.study=cloudStudy;
   if(!sameJson(localPayload,cloudPayload)){localStorage.setItem(DATA_KEY,JSON.stringify(cloudPayload));changed=true}
   if(cloudPomo){let localPomo={};try{localPomo=JSON.parse(localStorage.getItem('preppilot_pomodoro_v1')||'{}')}catch{}const mergedPomo={...cloudPomo};
    const sessions=[...(Array.isArray(cloudPomo.sessions)?cloudPomo.sessions:[])];const sessionIds=new Set(sessions.map(x=>x.id).filter(Boolean));(Array.isArray(localPomo.sessions)?localPomo.sessions:[]).forEach(x=>{if(x.id&&!sessionIds.has(x.id)){sessions.push(x);sessionIds.add(x.id)}});mergedPomo.sessions=sessions;
    const tasks=[...(Array.isArray(cloudPomo.plannedTasks)?cloudPomo.plannedTasks:[])];const taskIds=new Set(tasks.map(x=>x.id).filter(Boolean));(Array.isArray(localPomo.plannedTasks)?localPomo.plannedTasks:[]).forEach(x=>{if(x.id&&!taskIds.has(x.id)){tasks.push(x);taskIds.add(x.id)}});mergedPomo.plannedTasks=tasks;
    if(!sameJson(localPomo,mergedPomo)){localStorage.setItem('preppilot_pomodoro_v1',JSON.stringify(mergedPomo));changed=true}
   }
   if(advanced){let localAdvanced={};try{localAdvanced=JSON.parse(localStorage.getItem('preppilot_advanced_v3')||'{}')}catch{}if(!sameJson(localAdvanced,advanced)){localStorage.setItem('preppilot_advanced_v3',JSON.stringify(advanced));changed=true}}
  }else{
   const payload=getCloudPayload();
   const {error:upErr}=await client.from('user_data').upsert({user_id:user.id,payload,updated_at:new Date().toISOString()},{onConflict:'user_id'});
   if(upErr){ready=false;status('Could not initialise cloud data: '+upErr.message+' Check table grants and RLS policies.');return}
  }
  ready=true;localOnly=false;gate(false);status('Connected · signed in as '+user.email);loadDocs();
  if(window.location.search.includes('auth=confirm'))history.replaceState({},'',location.pathname);
  // Apply cloud data to the already-running modules. Never reload the page here:
  // JSONB key ordering can differ from local JSON serialization and cause reload loops.
  if(changed){
   if(typeof window.preppilotReloadFromStorage==='function')window.preppilotReloadFromStorage();
   window.dispatchEvent(new CustomEvent('preppilot:pomodoro-imported'));
   window.dispatchEvent(new CustomEvent('preppilot:render'));
  }
 }
 async function sync(){if(!ready||!client||!user)return;const {error}=await client.from('user_data').upsert({user_id:user.id,payload:getCloudPayload(),updated_at:new Date().toISOString()},{onConflict:'user_id'});if(error)status('Sync issue: '+error.message);else status('All changes synced · '+new Date().toLocaleTimeString());}
 // Observe writes made by the original PrepPilot app without changing its existing data model.
 const originalSet=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){originalSet.call(this,k,v);if((k===DATA_KEY||k==='preppilot_pomodoro_v1'||k==='preppilot_advanced_v3')&&ready){clearTimeout(syncTimer);syncTimer=setTimeout(sync,900)}};
 $('#saveCloudConfig')?.addEventListener('click',()=>{const url=$('#sbUrl').value.trim().replace(/\/$/,''),key=$('#sbKey').value.trim();if(!/^https:\/\/.+\.supabase\.co$/.test(url)||key.length<20){status('Enter a valid Supabase project URL and anon/publishable key.');return}localStorage.setItem(CFG_KEY,JSON.stringify({url,key}));client=window.supabase.createClient(url,key);gate(true);$('#authMessage').textContent='Supabase connected. Sign in or create your private account.';status('Connection saved. Create your account or sign in.');});
 $('#authLogin')?.addEventListener('click',async()=>{if(!client){status('Configure Supabase in Data & settings before signing in.');return}const button=$('#authLogin');button.disabled=true;status('Signing in…');try{const {data,error}=await client.auth.signInWithPassword({email:$('#authEmail').value.trim(),password:$('#authPassword').value});if(error)status(error.message);else await activateSession(data.session)}catch(e){status('Sign-in failed: '+(e?.message||String(e)))}finally{button.disabled=false}});
 $('#authSignup')?.addEventListener('click',async()=>{if(!client){status('First configure Supabase in Data & settings.');return}const {data,error}=await client.auth.signUp({email:$('#authEmail').value.trim(),password:$('#authPassword').value,options:{emailRedirectTo:location.origin+location.pathname}});if(error)status(error.message);else status(data.session?'Account created. Signing in…':'Check your email to confirm your account, then return here to sign in.');});
 $('#useLocalMode')?.addEventListener('click',()=>{localOnly=true;gate(false);status('Local-only mode. Configure Supabase in Data & settings for cross-device sync.')});
 $('#openAuth')?.addEventListener('click',()=>gate(true));
 $('#cloudSignOut')?.addEventListener('click',async()=>{if(client)await client.auth.signOut();ready=false;gate(true)});
 const oldClear=$('#clearData'); // leave the existing local backup controls intact
 window.addEventListener('online',()=>{if(ready)sync()});setInterval(()=>{if(ready&&navigator.onLine)sync()},45000);
 if('serviceWorker' in navigator && location.protocol.startsWith('http'))navigator.serviceWorker.register('./sw.js').catch(()=>{});
 // Exam documents use a private Storage bucket and per-user metadata rows.
 async function loadDocs(){const list=$('#docList');if(!list)return;const select=$('#docExamSelect');select.innerHTML='<option value="">Select exam</option>'+((()=>{try{return (JSON.parse(localStorage.getItem(DATA_KEY)||'{}').exams||[]).map(e=>`<option value="${e.id}">${String(e.name).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}</option>`).join('')}catch{return ''}})());if(!client||!user){list.innerHTML='<div class="empty-state">Sign in to view private exam documents.</div>';return}const {data,error}=await client.from('exam_documents').select('*').order('created_at',{ascending:false});if(error){list.textContent='Document table not ready. Run the supplied Supabase SQL setup.';return}list.innerHTML=data.length?data.map(d=>`<div class="doc-item"><div><strong>${String(d.file_name).replace(/[&<>]/g,'')}</strong><span>${d.document_type} · ${d.exam_name} · ${new Date(d.created_at).toLocaleDateString()}</span></div><div class="button-row"><button class="btn btn-quiet btn-small" data-doc-open="${d.id}">View</button><button class="btn btn-quiet btn-small" data-doc-delete="${d.id}">Delete</button></div></div>`).join(''):'<div class="empty-state">No documents uploaded yet.</div>';list.querySelectorAll('[data-doc-open]').forEach(b=>b.onclick=async()=>{const d=data.find(x=>x.id===b.dataset.docOpen);const {data:file,error}=await client.storage.from('admit-cards').createSignedUrl(d.storage_path,60);if(error)alert(error.message);else window.open(file.signedUrl,'_blank','noopener')});list.querySelectorAll('[data-doc-delete]').forEach(b=>b.onclick=async()=>{const d=data.find(x=>x.id===b.dataset.docDelete);if(!confirm('Delete this document?'))return;await client.storage.from('admit-cards').remove([d.storage_path]);await client.from('exam_documents').delete().eq('id',d.id);loadDocs()});}
 $('#uploadDoc')?.addEventListener('click',async()=>{if(!client||!user){alert('Sign in with your Supabase account before uploading.');return}const examId=$('#docExamSelect').value,file=$('#docFile').files[0];if(!examId||!file){alert('Choose an exam and a document first.');return}if(file.size>12*1024*1024){alert('Please keep each file under 12 MB.');return}const ex=(getLocal().exams||[]).find(x=>x.id===examId);const safeName=file.name.replace(/[^a-zA-Z0-9._-]/g,'_');const path=`${user.id}/${examId}/${Date.now()}-${safeName}`;status('Uploading document…');const {error}=await client.storage.from('admit-cards').upload(path,file,{upsert:false,contentType:file.type||'application/octet-stream'});if(error){status('Upload failed: '+error.message);return}const {error:dbErr}=await client.from('exam_documents').insert({user_id:user.id,exam_id:examId,exam_name:ex?.name||'Exam',document_type:$('#docType').value,file_name:file.name,storage_path:path});if(dbErr){await client.storage.from('admit-cards').remove([path]);status('Could not save document details: '+dbErr.message);return}$('#docFile').value='';status('Document uploaded securely.');loadDocs()});
 // In-app/browser reminders: checks deadlines and exam dates on app launch and once daily while open.
 async function reminders(){if(!('Notification'in window)||Notification.permission!=='granted')return;let d=getLocal(),today=new Date();today.setHours(0,0,0,0);const shownKey='preppilot_reminders_'+today.toISOString().slice(0,10);if(localStorage.getItem(shownKey))return;const alerts=[];(d.exams||[]).forEach(e=>[['Application deadline',e.applicationEnd],['Exam date',e.examDate],['Admit card expected',e.admitExpected]].forEach(([label,date])=>{if(!date)return;const n=Math.round((new Date(date+'T00:00:00')-today)/86400000);if(n>=0&&n<=7)alerts.push(`${e.name}: ${label} ${n===0?'is today':`in ${n} day(s)`}`)}));if(alerts.length)new Notification('PrepPilot reminders',{body:alerts.slice(0,4).join('\n')});localStorage.setItem(shownKey,'1')}
 $('#enableNotifs')?.addEventListener('click',async()=>{if(!('Notification'in window)){$('#notifStatus').textContent='This browser does not support notifications.';return}const p=await Notification.requestPermission();$('#notifStatus').textContent=p==='granted'?'Notifications enabled. PrepPilot checks reminders when the site is open.':'Notification permission: '+p});
 document.addEventListener('click',e=>{if(e.target.closest('[data-view="exams"]'))setTimeout(loadDocs,100)});setTimeout(()=>{loadDocs();reminders()},1200);setInterval(reminders,6*60*60*1000);
 boot().catch(e=>{status('PrepPilot could not initialise Supabase: '+(e?.message||String(e)));gate(true)});
})();
