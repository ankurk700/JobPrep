(() => {
  'use strict';
  const KEY = 'preppilot_data_v1';
  const PREF_KEY = 'preppilot_advanced_v3';
  const $ = (s, root=document) => root.querySelector(s);
  const $$ = (s, root=document) => [...root.querySelectorAll(s)];
  const todayISO = () => { const d=new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; };
  const esc = v => String(v ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const dateFmt = v => v ? new Date(`${v}T00:00:00`).toLocaleDateString('en-IN',{day:'2-digit',month:'short',year:'numeric'}) : '—';
  const daysUntil = v => Math.round((new Date(`${v}T00:00:00`) - new Date(`${todayISO()}T00:00:00`))/86400000);
  const read = () => { try { const base=JSON.parse(localStorage.getItem(KEY)||'{}');let prefs=JSON.parse(localStorage.getItem(PREF_KEY)||'null');if(!prefs){prefs={settings:base.settings||{},notificationHistory:base.notificationHistory||[]};localStorage.setItem(PREF_KEY,JSON.stringify(prefs));}base.exams??=[];base.tasks??=[];return {...base,settings:{reminderLeadDays:[14,7,3,1,0],browserNotifications:false,...(prefs.settings||{})},notificationHistory:Array.isArray(prefs.notificationHistory)?prefs.notificationHistory:[]}; } catch { return {exams:[],tasks:[],notificationHistory:[],settings:{reminderLeadDays:[14,7,3,1,0],browserNotifications:false}}; } };
  const save = d => localStorage.setItem(PREF_KEY, JSON.stringify({settings:d.settings||{reminderLeadDays:[14,7,3,1,0],browserNotifications:false},notificationHistory:d.notificationHistory||[]}));
  const categories = ['UPSC & Central Civil Services','State Public Service Commissions','SSC','Banking & Insurance','Railways','Defence Services','CAPF & Police','Teaching & Education','Regulatory Bodies','PSU & Engineering','Judiciary & Law','State Government','Research & Fellowship','Other / Unclassified'];
  const eventTypes = [
    ['Notification','notificationDate'],['Application opens','applicationStart'],['Application deadline','applicationEnd'],
    ['Correction deadline','correctionDeadline'],['Admit card expected','admitExpected'],['Admit card released','admitReleased'],['Exam date','examDate'],['Next stage / interview','nextStageDate'],['Expected result','resultExpected'],['Result declared','resultDeclaredDate']
  ];
  const allEvents = d => (d.exams||[]).flatMap(e=>eventTypes.filter(([label,key])=>e[key]).map(([label,key])=>({
    id:`${e.id}:${key}:${e[key]}`, examId:e.id, exam:e.name||'Untitled exam', category:e.category||'Other / Unclassified',
    type:label, key, date:e[key], days:daysUntil(e[key]), status:e.applicationStatus||'Not applied', url:key==='applicationEnd'||key==='applicationStart'?e.applicationUrl:e.url
  })));
  const toast = msg => { const el=$('#toast'); if(!el)return;el.textContent=msg;el.classList.add('show');clearTimeout(window.__ppToastTimer);window.__ppToastTimer=setTimeout(()=>el.classList.remove('show'),2800); };
  const showOsNotification = (title, body, tag='preppilot') => { const options={body,tag,icon:'./icon-192.png',badge:'./icon-192.png'}; if('serviceWorker'in navigator){navigator.serviceWorker.ready.then(reg=>reg.showNotification(title,options)).catch(()=>{try{new Notification(title,options)}catch{}});}else{try{new Notification(title,options)}catch{}} };

  function populateCategoryFilter(){
    const el=$('#examCategoryFilter'); if(!el)return;
    const current=el.value||'all', present=[...new Set(read().exams.map(e=>e.category||'Other / Unclassified'))].sort();
    const opts=[...new Set([...categories,...present])];
    el.innerHTML='<option value="all">All exam categories</option>'+opts.map(x=>`<option value="${esc(x)}">${esc(x)}</option>`).join('');
    if(opts.includes(current))el.value=current;
  }
  function renderPipeline(){
    const el=$('#applicationPipelineSummary');if(!el)return;
    const exams=read().exams,applied=exams.filter(e=>['Submitted — fee pending','Applied — payment complete','Admit card released','Exam completed','Result awaited','Result declared'].includes(e.applicationStatus)).length;
    const open=exams.filter(e=>['Applications open','Drafting application','Submitted — fee pending','Correction window open'].includes(e.applicationStatus)).length;
    const not=exams.filter(e=>!e.applicationStatus||e.applicationStatus==='Not applied'||e.applicationStatus==='Not started'||e.applicationStatus==='Notification awaited').length;
    const upcoming=exams.filter(e=>e.examDate&&daysUntil(e.examDate)>=0).length;
    el.innerHTML=[['Tracked exams',exams.length,'neutral'],['Applications submitted',applied,'green'],['Action needed',open+not,'amber'],['Upcoming exams',upcoming,'blue']].map(([label,value,cls])=>`<div class="pipeline-chip ${cls}"><span>${label}</span><strong>${value}</strong></div>`).join('');
  }
  function renderDeadlines(){
    const list=$('#deadlineGroups');if(!list)return;
    const d=read(),range=$('#deadlineRange')?.value||'all',type=$('#deadlineType')?.value||'all';
    let events=allEvents(d).filter(e=>type==='all'||e.type===type);
    events=events.filter(e=>range==='all'||(range==='overdue'?e.days<0:(e.days>=0&&e.days<=Number(range))));
    events.sort((a,b)=>a.date.localeCompare(b.date));
    $('#deadlineSummary').textContent=`${events.length} milestone${events.length===1?'':'s'} · ${events.filter(e=>e.days>=0&&e.days<=7).length} within 7 days`;
    if(!events.length){list.innerHTML='<div class="task-empty">No milestones match this view. Add dates to your exam records to build your calendar.</div>';return;}
    const groups={};events.forEach(e=>(groups[e.date]??=[]).push(e));
    list.innerHTML=Object.entries(groups).map(([date,items])=>`<section class="deadline-group"><div class="deadline-date"><div><strong>${dateFmt(date)}</strong><span>${new Date(`${date}T00:00:00`).toLocaleDateString('en-IN',{weekday:'long'})}</span></div><b class="deadline-count ${daysUntil(date)<0?'past':daysUntil(date)<=7?'urgent':daysUntil(date)<=30?'soon':''}">${daysUntil(date)<0?`${Math.abs(daysUntil(date))}d overdue`:daysUntil(date)===0?'Today':`${daysUntil(date)}d left`}</b></div>${items.map(e=>`<div class="deadline-item"><div class="deadline-type">${esc(e.type)}</div><div class="deadline-info"><strong>${esc(e.exam)}</strong><span>${esc(e.category)} · ${esc(e.status)}</span></div><div class="deadline-actions"><button class="text-button" data-deadline-edit="${esc(e.examId)}">Edit exam ↗</button>${e.url?`<a href="${esc(e.url)}" target="_blank" rel="noopener">Official link ↗</a>`:''}</div></div>`).join('')}</section>`).join('');
  }
  function icsDate(iso){return iso.replaceAll('-','')+'T090000';}
  function exportCalendar(){
    const ev=allEvents(read()).filter(x=>x.date).sort((a,b)=>a.date.localeCompare(b.date));
    const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//PrepPilot//Government Exam Calendar//EN','CALSCALE:GREGORIAN'];
    ev.forEach(e=>{lines.push('BEGIN:VEVENT',`UID:${encodeURIComponent(e.id)}@preppilot`,`DTSTAMP:${new Date().toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,'')}`,`DTSTART:${icsDate(e.date)}`,`DTEND:${icsDate(e.date)}`,`SUMMARY:${(e.type+' — '+e.exam).replace(/[\\,;]/g,' ')}`,`DESCRIPTION:${(e.category+' | '+e.status).replace(/[\\,;]/g,' ')}`,'END:VEVENT')});
    lines.push('END:VCALENDAR');const blob=new Blob([lines.join('\r\n')],{type:'text/calendar;charset=utf-8'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=`preppilot-calendar-${todayISO()}.ics`;a.click();URL.revokeObjectURL(a.href);toast('Calendar file exported');
  }
  function reminderKey(e, lead){return `${e.id}|${lead}`;}
  function checkReminders(){
    const d=read(),leadDays=(d.settings.reminderLeadDays||[14,7,3,1,0]).map(Number),history=d.notificationHistory||[],known=new Set(history.map(x=>x.key));
    const created=[];
    allEvents(d).filter(e=>e.days>=0).filter(e=>!(e.key==='applicationEnd'&&['Applied — payment complete','Admit card released','Exam completed','Result awaited','Result declared','Withdrawn'].includes(e.status))).filter(e=>!(e.key==='admitExpected'&&(d.exams.find(x=>x.id===e.examId)?.admitReleased))).forEach(e=>{
      const threshold=leadDays.filter(n=>n>=e.days).sort((a,b)=>a-b)[0];
      if(threshold!==undefined&&!known.has(reminderKey(e,threshold))){
        const row={id:`n-${Date.now()}-${Math.random().toString(36).slice(2,7)}`,key:reminderKey(e,threshold),title:`${e.type}: ${e.exam}`,body:e.days===0?'Due today':`Due in ${e.days} day${e.days===1?'':'s'} · reminder threshold ${threshold} day${threshold===1?'':'s'}`,date:e.date,examId:e.examId,createdAt:new Date().toISOString(),read:false};
        history.unshift(row);known.add(row.key);created.push(row);
      }
    });
    if(created.length){d.notificationHistory=history.slice(0,250);save(d);if(d.settings.browserNotifications&&'Notification'in window&&Notification.permission==='granted')created.slice(0,3).forEach(n=>showOsNotification('PrepPilot · '+n.title,n.body,n.key));}
  }
  function renderNotifications(){
    const el=$('#notificationList');if(!el)return;const d=read(),rows=d.notificationHistory||[];
    const unread=rows.filter(n=>!n.read).length;$('#notificationNavCount').textContent=unread;
    el.innerHTML=rows.length?rows.slice(0,80).map(n=>`<article class="notification-item ${n.read?'is-read':'is-unread'}"><div class="notification-mark">${n.read?'✓':'!'}</div><div class="notification-copy"><strong>${esc(n.title)}</strong><span>${esc(n.body)} · ${dateFmt(n.date)}</span><small>Created ${new Date(n.createdAt).toLocaleString('en-IN')}</small></div><div class="notification-actions"><button class="text-button" data-notice-read="${esc(n.id)}">${n.read?'Read':'Mark read'}</button><button class="icon-action" data-notice-delete="${esc(n.id)}" title="Delete">×</button></div></article>`).join(''):'<div class="task-empty">No reminders have been generated yet. PrepPilot will create them when tracked milestones enter your selected reminder window.</div>';
  }
  function renderReminderSettings(){
    const el=$('#reminderLeadSettings');if(!el)return;const d=read(),selected=new Set((d.settings.reminderLeadDays||[]).map(Number));
    el.innerHTML=[30,14,7,3,1,0].map(n=>`<label class="reminder-day"><input type="checkbox" data-reminder-days="${n}" ${selected.has(n)?'checked':''}><span>${n===0?'On the day':`${n} days before`}</span></label>`).join('');
    $('#browserNotificationToggle').checked=!!d.settings.browserNotifications;
    $('#browserNotificationStatus').textContent=('Notification'in window)?(Notification.permission==='granted'?'Browser permission granted. Reminders can appear as desktop / OS notifications while PrepPilot is open.':Notification.permission==='denied'?'Browser notifications are blocked. Change this site permission in your browser settings.':'Enable browser permission to receive desktop / OS notifications while PrepPilot is open.'):'This browser does not support the Notification API.';
  }
  function renderAll(){populateCategoryFilter();renderPipeline();renderDeadlines();renderNotifications();renderReminderSettings();}
  $('#deadlineRange')?.addEventListener('change',renderDeadlines);$('#deadlineType')?.addEventListener('change',renderDeadlines);
  $('#exportCalendar')?.addEventListener('click',exportCalendar);
  $('#markAllRead')?.addEventListener('click',()=>{const d=read();d.notificationHistory=(d.notificationHistory||[]).map(n=>({...n,read:true}));save(d);renderNotifications();});
  $('#clearReadNotifications')?.addEventListener('click',()=>{const d=read();d.notificationHistory=(d.notificationHistory||[]).filter(n=>!n.read);save(d);renderNotifications();});
  $('#reminderLeadSettings')?.addEventListener('change',e=>{const cb=e.target.closest('[data-reminder-days]');if(!cb)return;const d=read(),vals=new Set((d.settings.reminderLeadDays||[]).map(Number));cb.checked?vals.add(Number(cb.dataset.reminderDays)):vals.delete(Number(cb.dataset.reminderDays));d.settings.reminderLeadDays=[...vals].sort((a,b)=>b-a);save(d);checkReminders();renderAll();toast('Reminder schedule saved');});
  $('#browserNotificationToggle')?.addEventListener('change',e=>{const d=read();d.settings.browserNotifications=e.target.checked;save(d);if(e.target.checked&&('Notification'in window)&&Notification.permission!=='granted'){$('#browserNotificationStatus').textContent='Click Enable browser notifications to grant permission.';}else renderReminderSettings();});
  $('#requestNotificationPermission')?.addEventListener('click',async()=>{if(!('Notification'in window)){$('#browserNotificationStatus').textContent='Notifications are not supported by this browser.';return;}const p=await Notification.requestPermission();const d=read();d.settings.browserNotifications=p==='granted';save(d);renderReminderSettings();toast(p==='granted'?'Browser notifications enabled':'Notification permission not granted');checkReminders();});
  $('#testNotification')?.addEventListener('click',()=>{if(!('Notification'in window)||Notification.permission!=='granted'){toast('Enable browser notification permission first');return;}showOsNotification('PrepPilot test notification','Your reminder channel is working while PrepPilot is open.','preppilot-test');});
  $('#notificationList')?.addEventListener('click',e=>{const b=e.target.closest('[data-notice-read],[data-notice-delete]');if(!b)return;const d=read();if(b.dataset.noticeRead)d.notificationHistory=d.notificationHistory.map(n=>n.id===b.dataset.noticeRead?{...n,read:true}:n);else d.notificationHistory=d.notificationHistory.filter(n=>n.id!==b.dataset.noticeDelete);save(d);renderNotifications();});
  $('#deadlineGroups')?.addEventListener('click',e=>{const b=e.target.closest('[data-deadline-edit]');if(!b)return;const trigger=document.querySelector(`[data-edit="exam"][data-id="${CSS.escape(b.dataset.deadlineEdit)}"]`);if(trigger)trigger.click();else{document.querySelector('[data-action="add-exam"]')?.click();}});
  // The exam modal already captures dynamically added FormData fields. These extras broaden it for central and state recruitment cycles.
  function injectExamFields(){
    const fields=$('#modalFields');if(!fields||!$('#modalTitle')?.textContent?.toLowerCase().includes('exam')||fields.querySelector('[name="category"]'))return;
    const add=(label,name,type='text',value='',placeholder='')=>{const wrap=document.createElement('div');wrap.className='field';const l=document.createElement('label');l.textContent=label;const input=document.createElement('input');input.name=name;input.type=type;input.value=value||'';if(placeholder)input.placeholder=placeholder;wrap.append(l,input);fields.append(wrap);};
    // This fallback only applies when upgrading from an older cached page whose exam modal lacks these fields.
    add('Recruitment category','category','text','Other / Unclassified','e.g. SSC, Railways, State PSC');
    add('State / region','stateRegion','text','','e.g. Uttar Pradesh');
    add('Recruitment year / cycle','cycle','text','','e.g. 2027');
  }
  document.addEventListener('click',e=>{if(e.target.closest('[data-action="add-exam"],[data-edit="exam"]'))setTimeout(injectExamFields,25);});
  document.addEventListener('click',e=>{const nav=e.target.closest('[data-view]');if(nav?.dataset.view==='deadlines')renderDeadlines();if(nav?.dataset.view==='notifications')renderNotifications();});
  document.addEventListener('change',e=>{if(e.target.closest('#examCategoryFilter')){}});
  window.addEventListener('preppilot:render',()=>{renderAll();checkReminders();});
  window.addEventListener('focus',()=>{checkReminders();renderAll();});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden){checkReminders();renderAll();}});
  // Run an initial reminder pass and continue checking while the site is open.
  const oldData=read();save(oldData);renderAll();checkReminders();setInterval(()=>{checkReminders();renderNotifications();},5*60*1000);
  // Make PrepPilot installable as a desktop PWA where the browser offers an install prompt.
  let deferredPrompt=null;window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();deferredPrompt=e;const b=$('#installApp');if(b)b.hidden=false;});
  $('#installApp')?.addEventListener('click',async()=>{if(!deferredPrompt)return;deferredPrompt.prompt();await deferredPrompt.userChoice;deferredPrompt=null;$('#installApp').hidden=true;});
})();
