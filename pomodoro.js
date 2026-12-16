(() => {
  'use strict';
  const KEY='preppilot_pomodoro_v1', $=s=>document.querySelector(s);
  const read=()=>{try{return JSON.parse(localStorage.getItem(KEY))||{sessions:[]}}catch{return {sessions:[]}}};
  let store=read(), mode='focus', remaining=25*60, total=25*60, running=false, tick=null, cycle=1, startedAt=null;
  const today=()=>{const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`};
  const mins=()=>Number($('#pomoFocus')?.value||25), short=()=>Number($('#pomoShort')?.value||5), long=()=>Number($('#pomoLong')?.value||15);
  const save=()=>localStorage.setItem(KEY,JSON.stringify(store));
  const fmt=s=>`${String(Math.floor(s/60)).padStart(2,'0')}:${String(s%60).padStart(2,'0')}`;
  const render=()=>{
    if(!$('#pomoClock'))return;
    $('#pomoClock').textContent=fmt(remaining);$('#pomoMode').textContent=mode==='focus'?'FOCUS SESSION':mode==='short'?'SHORT BREAK':'LONG BREAK';
    $('#pomoProgress').style.width=`${Math.max(0,Math.min(100,(1-remaining/total)*100))}%`;
    $('#pomoStart').textContent=running?'Pause': 'Start '+(mode==='focus'?'focus':'break');
    $('#pomoCycle').textContent=`Cycle ${cycle} of 4`;
    const day=today(), todayRows=store.sessions.filter(x=>x.date===day), totalM=todayRows.reduce((a,x)=>a+x.minutes,0);
    $('#pomoTodayCount').textContent=todayRows.length;$('#pomoTodayHours').textContent=totalM>=60?`${(totalM/60).toFixed(1)} hr`:`${totalM} min`;
    $('#pomoAllCount').textContent=store.sessions.length;
    let streak=0,d=new Date();while(store.sessions.some(x=>x.date===`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`)){streak++;d.setDate(d.getDate()-1)}$('#pomoStreak').textContent=`${streak} day${streak===1?'':'s'}`;
    const days=[];for(let i=6;i>=0;i--){const d2=new Date();d2.setDate(d2.getDate()-i);const iso=`${d2.getFullYear()}-${String(d2.getMonth()+1).padStart(2,'0')}-${String(d2.getDate()).padStart(2,'0')}`;days.push({iso,label:d2.toLocaleDateString('en-IN',{weekday:'short'}),m:store.sessions.filter(x=>x.date===iso).reduce((a,x)=>a+x.minutes,0)})}
    const max=Math.max(1,...days.map(x=>x.m));$('#pomoChart').innerHTML=days.map(d=>`<div class="chart-day"><span class="chart-value">${d.m?d.m+'m':''}</span><div class="chart-bar-bg"><div class="chart-bar" style="height:${Math.max(d.m?4:2,d.m/max*100)}%"></div></div><span class="chart-label">${d.label}</span></div>`).join('');
    const rows=[...store.sessions].reverse().slice(0,30);$('#pomoHistory').classList.toggle('empty-state',!rows.length);$('#pomoHistory').innerHTML=rows.length?rows.map(x=>`<div class="compact-item"><div><strong>${x.minutes} min focus · ${safe(x.subject||'General study')}</strong><span>${x.date} · ${safe(x.note||'Completed session')}</span></div><span class="compact-value">${new Date(x.at).toLocaleTimeString('en-IN',{hour:'2-digit',minute:'2-digit'})}</span></div>`).join(''):'No Pomodoros completed yet.';
  };
  const safe=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const finish=()=>{running=false;clearInterval(tick);tick=null;if(mode==='focus'){store.sessions.push({id:crypto.randomUUID?.()||String(Date.now()),date:today(),at:new Date().toISOString(),minutes:total/60,subject:$('#pomoSubject')?.value||'General study',note:$('#pomoNote')?.value||''});save();cycle=cycle%4+1;mode='short';total=(cycle===1?long():short())*60;remaining=total;}else{mode='focus';total=mins()*60;remaining=total;}render();if('Notification'in window&&Notification.permission==='granted')new Notification('PrepPilot timer',{body:mode==='focus'?'Break complete. Ready for another focus session?':'Focus block completed. Take a short break.'});};
  $('#pomoStart')?.addEventListener('click',()=>{if(running){running=false;clearInterval(tick);tick=null;$('#pomoStart').textContent='Resume';return}running=true;if(!startedAt)startedAt=Date.now();tick=setInterval(()=>{remaining--;render();if(remaining<=0)finish()},1000);render()});
  window.preppilotStartFocus=()=>{if(running&&mode==='focus')return;running=false;clearInterval(tick);tick=null;mode='focus';cycle=1;total=mins()*60;remaining=total;startedAt=Date.now();running=true;tick=setInterval(()=>{remaining--;render();if(remaining<=0)finish()},1000);render();};
  $('#pomoReset')?.addEventListener('click',()=>{running=false;clearInterval(tick);tick=null;mode='focus';total=mins()*60;remaining=total;render()});
  $('#pomoSkip')?.addEventListener('click',()=>{running=false;clearInterval(tick);tick=null;if(mode==='focus'){mode='short';cycle=cycle%4+1;total=(cycle===1?long():short())*60}else{mode='focus';total=mins()*60}remaining=total;render()});
  ['pomoFocus','pomoShort','pomoLong'].forEach(id=>$('#'+id)?.addEventListener('change',()=>{if(!running&&mode==='focus'){total=mins()*60;remaining=total;render()}}));
  $('#pomoExport')?.addEventListener('click',()=>{const csv=['date,at,minutes,subject,note',...store.sessions.map(x=>[x.date,x.at,x.minutes,x.subject,x.note].map(v=>'"'+String(v||'').replace(/"/g,'""')+'"').join(','))].join('\n');const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));a.download='preppilot-pomodoro.csv';a.click();URL.revokeObjectURL(a.href)});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)render()});render();
})();
