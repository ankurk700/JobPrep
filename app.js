(() => {
  'use strict';
  const STORAGE_KEY = 'preppilot_data_v1';
  const $ = (s, root=document) => root.querySelector(s);
  const $$ = (s, root=document) => [...root.querySelectorAll(s)];
  const todayISO = () => { const d=new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; };
  const uid = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2,7)}`;
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const dateFmt = value => value ? new Date(`${value}T00:00:00`).toLocaleDateString('en-IN',{day:'2-digit',month:'short',year:'numeric'}) : 'Not set';
  const shortDate = value => value ? new Date(`${value}T00:00:00`).toLocaleDateString('en-IN',{day:'2-digit',month:'short'}) : '—';
  const daysUntil = value => Math.ceil((new Date(`${value}T00:00:00`) - new Date(`${todayISO()}T00:00:00`))/86400000);
  const number = value => Number(value || 0);
  const emptyData = () => ({
    exams:[{id:uid(),name:'RBI Grade A',body:'Reserve Bank of India',category:'Regulatory Bodies',level:'National',stage:'Phase I & Phase II',examDate:'',notificationDate:'',applicationStart:'',applicationEnd:'',admitExpected:'',admitReleased:'',resultExpected:'',applicationStatus:'Not applied',prepStatus:'In progress',priority:'High',url:'',notes:'Starter entry — update dates and details from the official RBI notification.'}],
    topics:[],study:[],mocks:[],tasks:[],settings:{reminderLeadDays:[14,7,3,1,0],browserNotifications:false},notificationHistory:[]
  });
  let data;
  try { data = JSON.parse(localStorage.getItem(STORAGE_KEY)) || emptyData(); } catch { data = emptyData(); }
  ['exams','topics','study','mocks','tasks','notificationHistory'].forEach(k => { if (!Array.isArray(data[k])) data[k] = []; });
  data.settings = {...{reminderLeadDays:[14,7,3,1,0],browserNotifications:false}, ...(data.settings||{})};
  data.settings.studyGoals = {...{dailyHours:4,weeklyHours:28,monthlyHours:120}, ...(data.settings.studyGoals||{})};
  const save = () => { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); } catch { toast('Could not save. Browser storage may be full. Export a backup.'); } };
  let currentView='overview', editing=null, toastTimer;
  const toast = message => { const el=$('#toast'); el.textContent=message; el.classList.add('show'); clearTimeout(toastTimer); toastTimer=setTimeout(()=>el.classList.remove('show'),2600); };
  const readPomodoroStore = () => { try { return JSON.parse(localStorage.getItem('preppilot_pomodoro_v1') || '{}'); } catch { return {}; } };
  // Pomodoro history is the authoritative source for completed focus blocks.
  // This idempotent reconciliation repairs older builds where the timer history
  // was saved but its matching Study Log row was not.
  const reconcilePomodoroStudyLogs = (sessions = readPomodoroStore().sessions || []) => {
    if (!Array.isArray(sessions) || !sessions.length) return 0;
    const known = new Set(data.study.flatMap(row => [row.sourcePomodoroSessionId, row.id?.startsWith('pomo-') ? row.id.slice(5) : null]).filter(Boolean));
    let added = 0;
    sessions.forEach(session => {
      const sessionId = session?.id || session?.sessionId;
      if (!sessionId || known.has(sessionId)) return;
      const minutes = Math.max(1, Number(session.minutes || session.durationMinutes || 0));
      const at = session.at || session.completedAt || null;
      const derivedDate = at ? (() => { const d=new Date(at); return Number.isNaN(d.getTime()) ? todayISO() : `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; })() : todayISO();
      data.study.push({
        id:`pomo-${sessionId}`, date:session.date || derivedDate, examId:session.examId || '',
        subject:session.subject || 'General study', topic:session.taskTitle || '',
        hours:Number((minutes/60).toFixed(3)), pomodoros:1,
        notes:session.note || session.taskTitle || 'Completed Pomodoro focus session',
        sourcePomodoroSessionId:sessionId, source:'Pomodoro', at, taskId:session.taskId||''
      });
      known.add(sessionId); added += 1;
    });
    if (added) save();
    return added;
  };
  const examName = id => data.exams.find(x=>x.id===id)?.name || 'Unassigned';
  const statusClass = s => String(s||'').toLowerCase().replace(/[^a-z]+/g,'-');
  const pill = (s, cls='status-pill') => `<span class="${cls} ${statusClass(s)}">${esc(s||'—')}</span>`;
  const setView = view => {
    currentView=view;
    $$('.view').forEach(el=>el.classList.toggle('active',el.id===`view-${view}`));
    $$('.nav-item[data-view]').forEach(el=>el.classList.toggle('active',el.dataset.view===view));
    $('#currentSection').textContent=({overview:'Overview',exams:'Exam tracker',syllabus:'Syllabus',study:'Study log',insights:'Study insights',mocks:'Mock tests',planner:'Task planner',pomodoro:'Pomodoro',deadlines:'Deadlines & calendar',notifications:'Notification centre',settings:'Data & settings'})[view]||'Overview';
    $('#sidebar').classList.remove('open');
    render();
  };
  const examOptions = selected => `<option value="">Select exam</option>`+data.exams.map(e=>`<option value="${esc(e.id)}" ${e.id===selected?'selected':''}>${esc(e.name)}</option>`).join('');
  const field = (label,name,type='text',value='',opts={}) => {
    const full=opts.full?' full':''; const required=opts.required?'required':''; const placeholder=opts.placeholder?`placeholder="${esc(opts.placeholder)}"`:'';
    let control='';
    if(type==='select') control=`<select name="${name}" ${required}>${opts.options.map(v=>`<option ${String(value)===String(v)?'selected':''}>${esc(v)}</option>`).join('')}</select>`;
    else if(type==='examselect') control=`<select name="${name}" ${required}>${examOptions(value)}</select>`;
    else if(type==='textarea') control=`<textarea name="${name}" ${placeholder}>${esc(value)}</textarea>`;
    else control=`<input type="${type}" name="${name}" value="${esc(value)}" ${placeholder} ${opts.list?`list="${esc(opts.list)}"`:''} ${required} ${opts.step?`step="${opts.step}"`:''} ${opts.min!==undefined?`min="${opts.min}"`:''} ${opts.max!==undefined?`max="${opts.max}"`:''} />`;
    return `<div class="field${full}"><label>${esc(label)}${opts.required?' *':''}</label>${control}</div>`;
  };
  const formOpen=(title,subtitle,fields)=>{ $('#modalTitle').textContent=title; $('#modalEyebrow').textContent=subtitle; $('#modalFields').innerHTML=fields; $('#modalBackdrop').classList.remove('hidden'); setTimeout(()=>$('#modalFields input, #modalFields select, #modalFields textarea')?.focus(),30); };
  const closeModal=()=>{ $('#modalBackdrop').classList.add('hidden'); $('#modalForm').onsubmit=null; editing=null; };
  const openForm=(type,id=null)=>{
    const item=id?data[type==='exam'?'exams':type==='topic'?'topics':type==='study'?'study':type==='mock'?'mocks':'tasks'].find(x=>x.id===id):null;
    editing={type,id};
    if(type==='exam'){
      formOpen(item?'Edit exam':'Add an exam','APPLICATIONS & IMPORTANT DATES',
        field('Exam name','name','text',item?.name||'',{required:true})+field('Recruitment category','category','text',item?.category||'Other / Unclassified',{placeholder:'e.g. Banking & Insurance',list:'examCategorySuggestions'})+field('Exam level','level','select',item?.level||'National',{options:['National','State','Regional','Departmental','Institution-specific']})+field('State / region (if applicable)','stateRegion','text',item?.stateRegion||'',{placeholder:'e.g. Uttar Pradesh'})+field('Recruitment year / cycle','cycle','text',item?.cycle||'',{placeholder:'e.g. 2027'})+field('Conducting body','body','text',item?.body||'')+
        field('Stage / papers','stage','text',item?.stage||'',{placeholder:'e.g. Prelims, Mains, Interview'})+
        field('Preparation status','prepStatus','select',item?.prepStatus||'Planning',{options:['Planning','In progress','Revision','On hold','Completed']})+
        field('Priority','priority','select',item?.priority||'Medium',{options:['High','Medium','Low']})+
        field('Application status','applicationStatus','select',item?.applicationStatus||'Not applied',{options:['Not applied','Notification awaited','Applications open','Drafting application','Submitted — fee pending','Applied — payment complete','Correction window open','Admit card released','Exam completed','Result awaited','Result declared','Not eligible','Withdrawn']})+field('Application submitted on','appliedOn','date',item?.appliedOn||'')+field('Application / registration number (optional)','registrationNo','text',item?.registrationNo||'')+field('Fee payment status','feeStatus','select',item?.feeStatus||'Not applicable',{options:['Not applicable','Pending','Paid','Fee exempted','Refund requested','Refunded']})+field('Application fee (₹)','applicationFee','number',item?.applicationFee??'',{min:0,step:1})+field('Exam city / centre','examCity','text',item?.examCity||'')+field('Exam shift / reporting time','examShift','text',item?.examShift||'')+
        field('Notification date','notificationDate','date',item?.notificationDate||'')+field('Application opens','applicationStart','date',item?.applicationStart||'')+
        field('Application deadline','applicationEnd','date',item?.applicationEnd||'')+field('Correction window closes','correctionDeadline','date',item?.correctionDeadline||'')+field('Exam date','examDate','date',item?.examDate||'')+
        field('Admit card expected','admitExpected','date',item?.admitExpected||'')+field('Admit card released on','admitReleased','date',item?.admitReleased||'')+field('Next stage / interview date','nextStageDate','date',item?.nextStageDate||'')+
        field('Expected result date','resultExpected','date',item?.resultExpected||'')+field('Result declared on','resultDeclaredDate','date',item?.resultDeclaredDate||'')+field('Official notification URL','url','url',item?.url||'',{full:true,placeholder:'https://...'})+field('Application portal URL','applicationUrl','url',item?.applicationUrl||'',{full:true,placeholder:'https://...'})+field('Admit card download URL','admitUrl','url',item?.admitUrl||'',{full:true,placeholder:'https://...'})+
        field('Notes','notes','textarea',item?.notes||'',{full:true}));
    } else if(type==='topic'){
      formOpen(item?'Edit syllabus topic':'Add a syllabus topic','SYLLABUS MANAGEMENT',
        field('Exam','examId','examselect',item?.examId||'',{required:true})+field('Subject / section','subject','text',item?.subject||'',{required:true,placeholder:'e.g. General Awareness'})+
        field('Topic name','name','text',item?.name||'',{required:true})+field('Status','status','select',item?.status||'Not started',{options:['Not started','In progress','Revision','Done']})+
        field('Priority','priority','select',item?.priority||'Medium',{options:['High','Medium','Low']})+field('Confidence (1–5)','confidence','number',item?.confidence??3,{min:1,max:5})+
        field('Target date','targetDate','date',item?.targetDate||'')+field('Notes / weak areas','notes','textarea',item?.notes||'',{full:true}));
    } else if(type==='study'){
      formOpen(item?'Edit study session':'Log a study session','DAILY STUDY RECORD',
        field('Date','date','date',item?.date||todayISO(),{required:true})+field('Exam','examId','examselect',item?.examId||'')+
        field('Subject','subject','text',item?.subject||'',{required:true})+field('Topic covered','topic','text',item?.topic||'')+
        field('Focused hours','hours','number',item?.hours??1,{required:true,min:0.1,step:0.1})+field('Pomodoros','pomodoros','number',item?.pomodoros??0,{min:0,step:1})+
        field('What did you complete / learn?','notes','textarea',item?.notes||'',{full:true}));
    } else if(type==='mock'){
      formOpen(item?'Edit mock test':'Add a mock test','MOCK TEST ANALYSIS',
        field('Date','date','date',item?.date||todayISO(),{required:true})+field('Exam','examId','examselect',item?.examId||'',{required:true})+
        field('Test name / source','name','text',item?.name||'',{required:true,placeholder:'e.g. Full-length mock 01'})+
        field('Score obtained','score','number',item?.score??'',{required:true,min:0,step:0.01})+field('Maximum marks','maxScore','number',item?.maxScore??100,{required:true,min:0.01,step:0.01})+
        field('Percentile (optional)','percentile','number',item?.percentile??'',{min:0,max:100,step:0.01})+
        field('Accuracy % (optional)','accuracy','number',item?.accuracy??'',{min:0,max:100,step:0.1})+
        field('Section-wise scores','sections','text',item?.sections||'',{full:true,placeholder:'GA 18/25 · Quant 22/35 · Reasoning 28/40'})+
        field('Review: mistakes, weak areas, next actions','review','textarea',item?.review||'',{full:true}));
    } else if(type==='task'){
      formOpen(item?'Edit task':'Add a task','PREPARATION PLANNER',
        field('Task','title','text',item?.title||'',{required:true,full:true})+field('Due date','dueDate','date',item?.dueDate||todayISO(),{required:true})+
        field('Related exam','examId','examselect',item?.examId||'')+field('Priority','priority','select',item?.priority||'Medium',{options:['High','Medium','Low']})+
        field('Status','status','select',item?.status||'Open',{options:['Open','In progress','Done']})+field('Notes','notes','textarea',item?.notes||'',{full:true}));
    }
  };
  const collectForm=(type,fd)=>{
    const o=Object.fromEntries(fd.entries());
    if(type==='study'){o.hours=number(o.hours);o.pomodoros=number(o.pomodoros);}
    if(type==='topic'){o.confidence=Math.max(1,Math.min(5,number(o.confidence)||3));}
    if(type==='mock'){o.score=number(o.score);o.maxScore=number(o.maxScore);o.percentile=o.percentile===''?'':number(o.percentile);o.accuracy=o.accuracy===''?'':number(o.accuracy);}
    return o;
  };
  $('#modalForm').addEventListener('submit',e=>{
    e.preventDefault(); if(!editing)return; const {type,id}=editing;
    const key={exam:'exams',topic:'topics',study:'study',mock:'mocks',task:'tasks'}[type]; const idx=data[key].findIndex(x=>x.id===id);
    const existing=idx>=0?data[key][idx]:{}; const record={...existing,...collectForm(type,new FormData(e.currentTarget)),id:id||uid()};
    if(type==='study'){record.at=existing.at||new Date().toISOString();record.source=existing.source||'Manual';}
    if(idx>=0)data[key][idx]=record;else data[key].push(record); save(); closeModal(); render(); toast(id?'Changes saved':'Added successfully');
  });
  const deleteRecord=(key,id)=>{if(!confirm('Delete this entry? This cannot be undone unless you have a backup.'))return;const existing=data[key].find(x=>x.id===id);if(key==='study'&&existing?.sourcePomodoroSessionId){const ps=readPomodoroStore();const session=(ps.sessions||[]).find(x=>x.id===existing.sourcePomodoroSessionId);if(session?.taskId){const task=(ps.plannedTasks||[]).find(x=>x.id===session.taskId);if(task){task.completedPomodoros=Math.max(0,Number(task.completedPomodoros||0)-1);task.status=task.completedPomodoros>=Number(task.targetPomodoros||1)?'Completed':task.completedPomodoros?'In progress':'Planned';}}ps.sessions=(ps.sessions||[]).filter(x=>x.id!==existing.sourcePomodoroSessionId);localStorage.setItem('preppilot_pomodoro_v1',JSON.stringify(ps));window.dispatchEvent(new CustomEvent('preppilot:pomodoro-imported'));}data[key]=data[key].filter(x=>x.id!==id);save();render();toast('Entry deleted');};
  const weekStart = d => {const x=new Date(d);x.setHours(0,0,0,0);const day=(x.getDay()+6)%7;x.setDate(x.getDate()-day);return x;};
  const inCurrentWeek = iso => {if(!iso)return false;const d=new Date(`${iso}T00:00:00`),start=weekStart(new Date()),end=new Date(start);end.setDate(end.getDate()+7);return d>=start&&d<end;};
  const totalHours=arr=>arr.reduce((s,x)=>s+number(x.hours),0);
  const renderOverview=()=>{
    $('#statExams').textContent=data.exams.length;$('#examNavCount').textContent=data.exams.length;
    const weekHours=totalHours(data.study.filter(x=>inCurrentWeek(x.date)));$('#statHours').innerHTML=`${weekHours.toFixed(1)}<span class="unit">h</span>`;
    $('#statHoursFoot').textContent=weekHours?`${data.study.filter(x=>inCurrentWeek(x.date)).length} sessions logged this week`:'Log a session to build your trend';
    const done=data.topics.filter(x=>x.status==='Done').length;const pct=data.topics.length?Math.round(done/data.topics.length*100):0;
    $('#statSyllabus').innerHTML=`${pct}<span class="unit">%</span>`;$('#overallProgressBar').style.width=`${pct}%`;
    const mockPct=data.mocks.map(m=>m.maxScore?m.score/m.maxScore*100:null).filter(x=>x!==null);$('#statMocks').textContent=data.mocks.length;$('#statMockFoot').textContent=mockPct.length?`Average score: ${(mockPct.reduce((a,b)=>a+b,0)/mockPct.length).toFixed(1)}%`:'Average score: —';
    const events=[];data.exams.forEach(e=>[['Notification',e.notificationDate],['Application opens',e.applicationStart],['Application deadline',e.applicationEnd],['Correction deadline',e.correctionDeadline],['Admit card expected',e.admitExpected],['Admit card released',e.admitReleased],['Exam',e.examDate],['Next stage / interview',e.nextStageDate],['Expected result',e.resultExpected],['Result declared',e.resultDeclaredDate]].forEach(([label,date])=>{if(date&&daysUntil(date)>=0)events.push({date,label,name:e.name})}));
    events.sort((a,b)=>a.date.localeCompare(b.date));const upcoming=events.slice(0,5);
    $('#timelineList').innerHTML=upcoming.length?upcoming.map(ev=>`<div class="timeline-item"><div class="timeline-date">${dateFmt(ev.date)}</div><div class="timeline-rail"><span class="timeline-dot"></span></div><div class="timeline-copy"><strong>${esc(ev.label)} · ${esc(ev.name)}</strong><span>${daysUntil(ev.date)===0?'Today':`In ${daysUntil(ev.date)} day${daysUntil(ev.date)===1?'':'s'}`}</span></div></div>`).join(''):`<div class="timeline-empty">No upcoming dates entered. Add notification, application and exam dates to see your timeline.</div>`;
    const subjects={};data.topics.forEach(t=>{const k=t.subject||'Uncategorised';subjects[k]??={total:0,done:0};subjects[k].total++;if(t.status==='Done')subjects[k].done++;});
    const sorted=Object.entries(subjects).sort((a,b)=>b[1].total-a[1].total).slice(0,5);
    $('#subjectSnapshot').innerHTML=sorted.length?sorted.map(([s,v])=>`<div class="snapshot-row"><label>${esc(s)}</label><strong>${v.done}/${v.total}</strong><div class="progress-track"><span style="width:${v.total?Math.round(v.done/v.total*100):0}%"></span></div></div>`).join(''):`<div class="timeline-empty">Add topics to see subject-wise progress.</div>`;
    $('#totalStudyHours').textContent=`${totalHours(data.study).toFixed(1)} h`;
    const td=data.tasks.filter(t=>t.status==='Done').length;$('#completedTasks').textContent=`${td} / ${data.tasks.length}`;
    const recent=[...data.study].sort((a,b)=>b.date.localeCompare(a.date)).slice(0,4);
    $('#recentStudy').classList.toggle('empty-state',!recent.length);$('#recentStudy').innerHTML=recent.length?recent.map(x=>`<div class="compact-item"><div><strong>${esc(x.subject)}${x.topic?' · '+esc(x.topic):''}</strong><span>${dateFmt(x.date)} · ${esc(examName(x.examId))}</span></div><span class="compact-value">${number(x.hours).toFixed(1)} h</span></div>`).join(''):'No study sessions yet. Add your first session.';
    const actions=[];data.exams.forEach(e=>{[['Application deadline',e.applicationEnd],['Correction deadline',e.correctionDeadline],['Admit card expected',e.admitExpected],['Exam',e.examDate],['Next stage / interview',e.nextStageDate],['Expected result',e.resultExpected],['Result declared',e.resultDeclaredDate]].forEach(([label,d])=>{if(d&&daysUntil(d)>=0)actions.push({date:d,title:`${label} · ${e.name}`,sub:'Exam milestone'})})});data.tasks.filter(t=>t.status!=='Done'&&t.dueDate).forEach(t=>actions.push({date:t.dueDate,title:t.title,sub:'Task'}));actions.sort((a,b)=>a.date.localeCompare(b.date));
    $('#upcomingActions').classList.toggle('empty-state',!actions.length);$('#upcomingActions').innerHTML=actions.length?actions.slice(0,4).map(a=>`<div class="compact-item"><div><strong>${esc(a.title)}</strong><span>${esc(a.sub)} · ${dateFmt(a.date)}</span></div><span class="compact-value">${daysUntil(a.date)===0?'Today':`${daysUntil(a.date)}d`}</span></div>`).join(''):'Nothing due yet. Add tasks or exam dates.';
  };
  const renderExams=()=>{
    const q=($('#examSearch')?.value||'').toLowerCase(),filter=$('#examStatusFilter')?.value||'all',cat=$('#examCategoryFilter')?.value||'all',app=$('#applicationStatusFilter')?.value||'all';const rows=data.exams.filter(e=>(filter==='all'||e.prepStatus===filter)&&(cat==='all'||(e.category||'Other / Unclassified')===cat)&&(app==='all'||(e.applicationStatus||'Not applied')===app)&&`${e.name} ${e.body} ${e.stage} ${e.category||''} ${e.stateRegion||''}`.toLowerCase().includes(q));
    $('#examTableBody').innerHTML=rows.map(e=>`<tr><td><strong>${esc(e.name)}</strong><small>${esc(e.category||'Other / Unclassified')} · ${esc(e.body||'')} ${e.stage?'· '+esc(e.stage):''}</small></td><td>${e.examDate?`<strong>${dateFmt(e.examDate)}</strong><small class="countdown ${daysUntil(e.examDate)<=7?'urgent':daysUntil(e.examDate)<=30?'soon':''}">${daysUntil(e.examDate)<0?'Completed':daysUntil(e.examDate)===0?'Today':daysUntil(e.examDate)+' days remaining'}</small>`:'—'}</td><td><strong>${e.applicationEnd?dateFmt(e.applicationEnd):'—'}</strong><small class="countdown ${e.applicationEnd&&daysUntil(e.applicationEnd)<=7&&daysUntil(e.applicationEnd)>=0?'urgent':e.applicationEnd&&daysUntil(e.applicationEnd)<=30&&daysUntil(e.applicationEnd)>=0?'soon':''}">${e.applicationEnd?(daysUntil(e.applicationEnd)<0?'Deadline passed':daysUntil(e.applicationEnd)===0?'Deadline today':daysUntil(e.applicationEnd)+' days left'):' '}</small><small>${esc(e.applicationStatus||'Not started')}</small></td><td>${e.admitReleased?dateFmt(e.admitReleased):e.admitExpected?`Expected ${dateFmt(e.admitExpected)} · ${daysUntil(e.admitExpected)<0?'date passed':daysUntil(e.admitExpected)===0?'today':daysUntil(e.admitExpected)+'d'}`:'—'}</td><td>${pill(e.prepStatus)}</td><td>${pill(e.priority,'priority-pill')}</td><td><div class="row-actions"><button class="icon-action" data-edit="exam" data-id="${e.id}" title="Edit">✎</button><button class="icon-action" data-delete="exams" data-id="${e.id}" title="Delete">×</button></div></td></tr>`).join('');
    $('#examEmpty').classList.toggle('hidden',rows.length>0);
  };
  const renderSyllabus=()=>{
    const filter=$('#syllabusExamFilter')?.value||'all',status=$('#topicStatusFilter')?.value||'all';const rows=data.topics.filter(t=>(filter==='all'||t.examId===filter)&&(status==='all'||t.status===status));
    $('#syllabusExamFilter').innerHTML=`<option value="all">All exams</option>`+data.exams.map(e=>`<option value="${e.id}" ${filter===e.id?'selected':''}>${esc(e.name)}</option>`).join('');
    $('#syllabusSummary').textContent=`${rows.length} topic${rows.length===1?'':'s'} · ${rows.filter(x=>x.status==='Done').length} completed`;
    const groups={};rows.forEach(t=>{const key=`${t.examId||''}::${t.subject||'Uncategorised'}`;groups[key]??=[];groups[key].push(t);});
    $('#syllabusGroups').innerHTML=Object.keys(groups).length?Object.entries(groups).map(([key,items])=>{const [ex,subject]=key.split('::');const done=items.filter(x=>x.status==='Done').length;return `<section class="syllabus-group"><div class="syllabus-group-head"><strong>${esc(subject)} <span style="font-weight:400;color:#9aa2b2">· ${esc(examName(ex))}</span></strong><span>${done}/${items.length} done</span></div>${items.map(t=>`<div class="topic-row"><div class="topic-main"><strong>${esc(t.name)}</strong><span>${t.targetDate?'Target '+dateFmt(t.targetDate):t.notes?esc(t.notes):'No notes added'}</span></div><div class="topic-meta">${pill(t.status)}</div><div class="topic-meta">${t.confidence?`Confidence ${t.confidence}/5`:''}</div><div class="topic-actions"><button class="icon-action" data-edit="topic" data-id="${t.id}" title="Edit">✎</button><button class="icon-action" data-delete="topics" data-id="${t.id}" title="Delete">×</button></div></div>`).join('')}</section>`;}).join(''):`<div class="task-empty">No syllabus topics here yet. Add your first topic and start tracking progress.</div>`;
  };
  const renderStudy=()=>{
    const examSelect=$('#studyExamFilter'),subjectSelect=$('#studySubjectFilter');
    const examFilter=examSelect?.value||'all',subjectFilter=subjectSelect?.value||'all',rangeFilter=$('#studyRangeFilter')?.value||'all';
    if(examSelect){const keep=examFilter;examSelect.innerHTML='<option value="all">All exams</option>'+data.exams.map(e=>`<option value="${esc(e.id)}">${esc(e.name)}</option>`).join('');examSelect.value=[...examSelect.options].some(o=>o.value===keep)?keep:'all';}
    const subjects=[...new Set(data.study.map(x=>x.subject).filter(Boolean))].sort((a,b)=>a.localeCompare(b));
    if(subjectSelect){const keep=subjectFilter;subjectSelect.innerHTML='<option value="all">All subjects</option>'+subjects.map(x=>`<option value="${esc(x)}">${esc(x)}</option>`).join('');subjectSelect.value=subjects.includes(keep)?keep:'all';}
    const days=rangeFilter==='all'?null:Number(rangeFilter);const cutoff=days?new Date():null;if(cutoff){cutoff.setHours(0,0,0,0);cutoff.setDate(cutoff.getDate()-days+1)}
    const rowsFiltered=data.study.filter(x=>(examSelect?.value==='all'||!examSelect?.value||x.examId===examSelect.value)&&(subjectSelect?.value==='all'||!subjectSelect?.value||x.subject===subjectSelect.value)&&(!cutoff||new Date(`${x.date}T00:00:00`)>=cutoff));
    const total=totalHours(rowsFiltered),week=totalHours(rowsFiltered.filter(x=>inCurrentWeek(x.date))),pom=rowsFiltered.reduce((sum,x)=>sum+number(x.pomodoros),0);
    $('#studyTotal').innerHTML=`${total.toFixed(1)}<span class="unit">h</span>`;$('#studyWeek').innerHTML=`${week.toFixed(1)}<span class="unit">h</span>`;$('#studyPomodoros').textContent=pom;
    const daily=Number(data.settings.studyGoals.dailyHours)||4,weekly=Number(data.settings.studyGoals.weeklyHours)||28,monthly=Number(data.settings.studyGoals.monthlyHours)||120;
    const now=new Date(),today=todayISO(),monthPrefix=today.slice(0,7);
    const dailyHours=totalHours(data.study.filter(x=>x.date===today)),weeklyHours=totalHours(data.study.filter(x=>inCurrentWeek(x.date))),monthlyHours=totalHours(data.study.filter(x=>(x.date||'').startsWith(monthPrefix)));
    const paintGoal=(key,value,target,label)=>{const pct=Math.min(100,target?value/target*100:0);const bar=$(`#${key}Bar`),txt=$(`#${key}Text`),p=$(`#${key}Pct`);if(bar)bar.style.width=`${pct}%`;if(txt)txt.textContent=`${value.toFixed(1)} / ${target} h ${label}`;if(p)p.textContent=`${Math.round(pct)}%`;};
    paintGoal('dailyGoal',dailyHours,daily,'today');paintGoal('weeklyGoal',weeklyHours,weekly,'this week');paintGoal('monthlyGoal',monthlyHours,monthly,'this month');
    [['dailyGoalInput',daily],['weeklyGoalInput',weekly],['monthlyGoalInput',monthly]].forEach(([id,v])=>{const el=$(`#${id}`);if(el&&document.activeElement!==el)el.value=v;});
    const chartDays=[];for(let i=6;i>=0;i--){const d=new Date(now);d.setDate(d.getDate()-i);const iso=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;chartDays.push({iso,label:d.toLocaleDateString('en-IN',{weekday:'short'}),hours:totalHours(rowsFiltered.filter(x=>x.date===iso))});}
    const max=Math.max(1,...chartDays.map(x=>x.hours));$('#weeklyChart').innerHTML=chartDays.map(d=>`<div class="chart-day"><span class="chart-value">${d.hours?d.hours.toFixed(1)+'h':' '}</span><div class="chart-bar-bg"><div class="chart-bar" style="height:${Math.max(d.hours?4:2,d.hours/max*100)}%"></div></div><span class="chart-label">${d.label}</span></div>`).join('');
    const rows=[...rowsFiltered].sort((a,b)=>(b.date||'').localeCompare(a.date||'')||(b.at||'').localeCompare(a.at||''));
    $('#studyTableBody').innerHTML=rows.map(x=>`<tr><td>${dateFmt(x.date)}</td><td>${esc(examName(x.examId))}</td><td><strong>${esc(x.subject)}</strong><small>${esc(x.topic||'')}</small></td><td>${number(x.hours).toFixed(2)}</td><td>${number(x.pomodoros)}</td><td>${x.source==='Pomodoro'?'<span class="source-tag pomo-source">Pomodoro</span>':'<span class="source-tag">Manual</span>'}</td><td>${esc(x.notes||'—')}</td><td><div class="row-actions"><button class="icon-action" data-edit="study" data-id="${x.id}">✎</button><button class="icon-action" data-delete="study" data-id="${x.id}">×</button></div></td></tr>`).join('');$('#studyEmpty').classList.toggle('hidden',rows.length>0);
  };
  const renderInsights=()=>{
    const examSelect=$('#insightsExamFilter'),rangeSelect=$('#insightsRangeFilter');if(!examSelect||!rangeSelect)return;
    const examFilter=examSelect.value||'all',range=rangeSelect.value||'90';
    examSelect.innerHTML='<option value="all">All examinations</option>'+data.exams.map(e=>`<option value="${esc(e.id)}">${esc(e.name)}</option>`).join('');examSelect.value=[...examSelect.options].some(o=>o.value===examFilter)?examFilter:'all';
    const cutoff=range==='all'?null:new Date();if(cutoff){cutoff.setHours(0,0,0,0);cutoff.setDate(cutoff.getDate()-Number(range)+1)}
    const rows=data.study.filter(x=>(examSelect.value==='all'||x.examId===examSelect.value)&&(!cutoff||new Date(`${x.date}T00:00:00`)>=cutoff));
    const hours=totalHours(rows),dates=[...new Set(rows.map(x=>x.date).filter(Boolean))].sort();
    $('#insightHours').innerHTML=`${hours.toFixed(1)}<span class="unit">h</span>`;$('#insightHoursFoot').textContent=range==='all'?'All recorded study':'Selected period';$('#insightActiveDays').textContent=dates.length;
    $('#insightAverage').innerHTML=`${(dates.length?hours/dates.length:0).toFixed(1)}<span class="unit">h</span>`;
    const dateSet=new Set(data.study.filter(x=>examSelect.value==='all'||x.examId===examSelect.value).map(x=>x.date));let streak=0,cur=new Date();cur.setHours(0,0,0,0);const isoNow=todayISO();if(!dateSet.has(isoNow))cur.setDate(cur.getDate()-1);while(dateSet.has(`${cur.getFullYear()}-${String(cur.getMonth()+1).padStart(2,'0')}-${String(cur.getDate()).padStart(2,'0')}`)&&streak<366){streak++;cur.setDate(cur.getDate()-1)}$('#insightStreak').textContent=streak;$('#insightStreakFoot').textContent=streak?'Keep your momentum going':'Log a session to start a streak';
    // 13-week activity heatmap, always anchored to the current local day.
    const allRows=rows,byDate={};allRows.forEach(x=>byDate[x.date]=(byDate[x.date]||0)+number(x.hours));const start=new Date();start.setHours(0,0,0,0);start.setDate(start.getDate()-90);start.setDate(start.getDate()-start.getDay());const cells=[];for(let i=0;i<91;i++){const d=new Date(start);d.setDate(start.getDate()+i);const iso=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`,h=byDate[iso]||0,level=h===0?0:h<1?1:h<2?2:h<4?3:4;cells.push(`<span class="heat-cell heat-${level}" title="${iso}: ${h.toFixed(2)} hours"></span>`)}$('#studyHeatmap').innerHTML=cells.join('');
    const monthLabels=[];let lastMonth='';for(let i=0;i<91;i+=7){const d=new Date(start);d.setDate(start.getDate()+i);const m=d.toLocaleDateString('en-IN',{month:'short'});if(m!==lastMonth){monthLabels.push(m);lastMonth=m}}$('#heatmapMonths').textContent=monthLabels.join('   ');
    const subjectMap={};rows.forEach(x=>{const k=x.subject||'General study';subjectMap[k]=(subjectMap[k]||0)+number(x.hours)});const subjects=Object.entries(subjectMap).sort((a,b)=>b[1]-a[1]).slice(0,10),maxSubject=Math.max(0.1,...subjects.map(x=>x[1]));$('#subjectHoursChart').innerHTML=subjects.length?subjects.map(([name,value],i)=>`<div class="subject-hour-row"><div><strong>${esc(name)}</strong><span>${value.toFixed(2)} h</span></div><div class="subject-hour-track"><span style="width:${value/maxSubject*100}%"></span></div></div>`).join(''):'<div class="insight-empty">Complete a Pomodoro or log a study session to see your subject breakdown.</div>';
    const buckets=[['Early morning',5,8],['Morning',8,12],['Afternoon',12,17],['Evening',17,21],['Night',21,29]],counts=buckets.map(([label,from,to])=>({label,hours:rows.filter(x=>{const stamp=x.at||x.createdAt;if(!stamp)return false;const dt=new Date(stamp);if(Number.isNaN(dt.getTime()))return false;let hr=dt.getHours();if(hr<5)hr+=24;return hr>=from&&hr<to}).reduce((sum,x)=>sum+number(x.hours),0)})),maxBucket=Math.max(0.1,...counts.map(x=>x.hours));$('#timeOfDayChart').innerHTML=counts.some(x=>x.hours>0)?counts.map(x=>`<div class="time-slot"><div><strong>${x.label}</strong><span>${x.hours.toFixed(2)} h</span></div><div class="subject-hour-track"><span style="width:${x.hours/maxBucket*100}%"></span></div></div>`).join(''):'<div class="insight-empty">Time-of-day insights will appear as you record timestamped sessions. Pomodoro sessions are timestamped automatically.</div>';
    const recentWeeks=[];const monday=d=>{const x=new Date(d);x.setHours(0,0,0,0);x.setDate(x.getDate()-(x.getDay()+6)%7);return x};const thisMonday=monday(new Date());for(let w=5;w>=0;w--){const d=new Date(thisMonday);d.setDate(d.getDate()-w*7);const end=new Date(d);end.setDate(end.getDate()+7);recentWeeks.push({start:d,end,label:d.toLocaleDateString('en-IN',{day:'2-digit',month:'short'})});}
    const topSubjects=[...new Set(rows.map(x=>x.subject||'General study'))].map(name=>({name,total:rows.filter(x=>(x.subject||'General study')===name).reduce((sum,x)=>sum+number(x.hours),0)})).sort((a,b)=>b.total-a.total).slice(0,7);const matrixHead=`<div class="matrix-row matrix-head"><span>SUBJECT</span>${recentWeeks.map(w=>`<span>${w.label}</span>`).join('')}</div>`;const matrixRows=topSubjects.map(s=>`<div class="matrix-row"><strong>${esc(s.name)}</strong>${recentWeeks.map(w=>{const value=rows.filter(x=>(x.subject||'General study')===s.name&&new Date(`${x.date}T00:00:00`)>=w.start&&new Date(`${x.date}T00:00:00`)<w.end).reduce((sum,x)=>sum+number(x.hours),0);return `<span class="matrix-cell ${value?'has-hours':''}" title="${s.name}: ${value.toFixed(2)} hours">${value?value.toFixed(1)+'h':'—'}</span>`}).join('')}</div>`).join('');$('#weeklySubjectMatrix').innerHTML=topSubjects.length?`<div class="matrix-wrap">${matrixHead}${matrixRows}</div>`:'<div class="insight-empty">Your subject-by-week matrix will appear after you record study time.</div>';
  };
  const renderMocks=()=>{
    const vals=data.mocks.map(m=>m.maxScore?m.score/m.maxScore*100:null).filter(x=>x!==null);const avg=vals.length?vals.reduce((a,b)=>a+b,0)/vals.length:null;$('#mockTotal').textContent=data.mocks.length;$('#mockAverage').textContent=avg===null?'—':`${avg.toFixed(1)}%`;$('#mockBest').textContent=vals.length?`${Math.max(...vals).toFixed(1)}%`:'—';
    const rows=[...data.mocks].sort((a,b)=>b.date.localeCompare(a.date));$('#mockTableBody').innerHTML=rows.map(m=>{const pct=m.maxScore?m.score/m.maxScore*100:0;return `<tr><td>${dateFmt(m.date)}</td><td>${esc(examName(m.examId))}</td><td><strong>${esc(m.name)}</strong><small>${esc(m.sections||'')}</small></td><td>${m.score} / ${m.maxScore}</td><td><strong>${pct.toFixed(1)}%</strong></td><td>${m.percentile!==''&&m.percentile!==undefined?m.percentile:'—'}</td><td>${esc(m.review||'—')}</td><td><div class="row-actions"><button class="icon-action" data-edit="mock" data-id="${m.id}">✎</button><button class="icon-action" data-delete="mocks" data-id="${m.id}">×</button></div></td></tr>`}).join('');$('#mockEmpty').classList.toggle('hidden',rows.length>0);
  };
  const renderTasks=()=>{
    const f=$('#taskFilter')?.value||'all';const rows=[...data.tasks].filter(t=>f==='all'||(f==='open'&&t.status!=='Done')||(f==='done'&&t.status==='Done')||(f==='overdue'&&t.status!=='Done'&&t.dueDate&&daysUntil(t.dueDate)<0)).sort((a,b)=>(a.status==='Done')-(b.status==='Done')||(a.dueDate||'').localeCompare(b.dueDate||''));
    $('#taskSummary').textContent=`${data.tasks.filter(t=>t.status==='Done').length}/${data.tasks.length} completed`;
    $('#taskList').innerHTML=rows.length?rows.map(t=>`<div class="task-card ${t.status==='Done'?'is-done':''}"><input class="task-check" type="checkbox" data-task-check="${t.id}" ${t.status==='Done'?'checked':''} aria-label="Mark ${esc(t.title)} complete"/><div class="task-content"><strong>${esc(t.title)}</strong><span>${esc(examName(t.examId))} · ${esc(t.notes||t.status||'Open')}</span></div><div class="task-right"><span class="task-date">${t.dueDate?dateFmt(t.dueDate):'No date'}</span>${pill(t.priority,'priority-pill')}<button class="icon-action" data-edit="task" data-id="${t.id}">✎</button><button class="icon-action" data-delete="tasks" data-id="${t.id}">×</button></div></div>`).join(''):`<div class="task-empty">No tasks in this view. Add a small, specific next action.</div>`;
  };
  const render=()=>{renderOverview();renderExams();renderSyllabus();renderStudy();renderInsights();renderMocks();renderTasks();$('#examNavCount').textContent=data.exams.length;window.dispatchEvent(new CustomEvent('preppilot:render'));};
  // Cloud startup can replace the local payload after this module has rendered.
  // Re-read it into the live app model rather than forcing a full page reload.
  window.preppilotReloadFromStorage = () => {
    try {
      const incoming = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
      if (!incoming || typeof incoming !== 'object' || Array.isArray(incoming)) return;
      data = { ...data, ...incoming };
      ['exams','topics','study','mocks','tasks','notificationHistory'].forEach(k => { if (!Array.isArray(data[k])) data[k] = []; });
      data.settings = { ...{reminderLeadDays:[14,7,3,1,0],browserNotifications:false}, ...(data.settings || {}) };
      data.settings.studyGoals = { ...{dailyHours:4,weeklyHours:28,monthlyHours:120}, ...(data.settings.studyGoals||{}) };
      reconcilePomodoroStudyLogs();
      render();
    } catch (error) { toast('Could not apply your synced data. Please reload once and check your backup.'); }
  };
  const download=(name,content,mime)=>{const blob=new Blob([content],{type:mime});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=name;a.click();URL.revokeObjectURL(url);};
  const exportBackup=()=>{let advanced={},pomodoro={};try{advanced=JSON.parse(localStorage.getItem('preppilot_advanced_v3')||'{}')}catch{}try{pomodoro=JSON.parse(localStorage.getItem('preppilot_pomodoro_v1')||'{}')}catch{}const backup={app:'PrepPilot',version:3,exportedAt:new Date().toISOString(),data,advanced,pomodoro};download(`preppilot-backup-${todayISO()}.json`,JSON.stringify(backup,null,2),'application/json');toast('Backup downloaded');};
  const csvCell=v=>`"${String(v??'').replace(/"/g,'""')}"`;
  const exportCSV=key=>{const arr=data[key]||[];if(!arr.length){toast('No data available to export');return;}const cols=[...new Set(arr.flatMap(o=>Object.keys(o)))];const csv=[cols.map(csvCell).join(','),...arr.map(o=>cols.map(k=>csvCell(o[k])).join(','))].join('\r\n');download(`preppilot-${key}-${todayISO()}.csv`,csv,'text/csv;charset=utf-8');toast('CSV downloaded');};
  const importBackup=file=>{const reader=new FileReader();reader.onload=()=>{try{const obj=JSON.parse(reader.result);const incoming=obj.data||obj;if(!['exams','topics','study','mocks','tasks'].every(k=>Array.isArray(incoming[k])))throw new Error('Invalid backup');if(!confirm('This will replace all PrepPilot data currently saved in this browser. Continue?'))return;data={...data,...incoming,exams:incoming.exams,topics:incoming.topics,study:incoming.study,mocks:incoming.mocks,tasks:incoming.tasks,settings:{...data.settings,...(incoming.settings||{})},notificationHistory:Array.isArray(incoming.notificationHistory)?incoming.notificationHistory:[]};if(obj.advanced&&typeof obj.advanced==='object')localStorage.setItem('preppilot_advanced_v3',JSON.stringify(obj.advanced));if(obj.pomodoro&&typeof obj.pomodoro==='object'){localStorage.setItem('preppilot_pomodoro_v1',JSON.stringify(obj.pomodoro));window.dispatchEvent(new CustomEvent('preppilot:pomodoro-imported'));}save();render();toast('Backup restored successfully');}catch{toast('That file is not a valid PrepPilot backup');}};reader.readAsText(file);};

  $$('.nav-item[data-view]').forEach(b=>b.addEventListener('click',()=>setView(b.dataset.view)));
  $$('[data-nav]').forEach(b=>b.addEventListener('click',()=>setView(b.dataset.nav)));
  $$('[data-action]').forEach(b=>b.addEventListener('click',()=>openForm(({ 'add-exam':'exam','add-topic':'topic','add-study':'study','add-mock':'mock','add-task':'task'})[b.dataset.action])));
  $('#mobileMenu').addEventListener('click',()=>$('#sidebar').classList.toggle('open'));
  $('#closeModal').addEventListener('click',closeModal);$('#cancelModal').addEventListener('click',closeModal);$('#modalBackdrop').addEventListener('click',e=>{if(e.target===$('#modalBackdrop'))closeModal();});
  document.addEventListener('keydown',e=>{if(e.key==='Escape')closeModal();});
  document.addEventListener('click',e=>{const edit=e.target.closest('[data-edit]'),del=e.target.closest('[data-delete]');if(edit)openForm(edit.dataset.edit,edit.dataset.id);if(del)deleteRecord(del.dataset.delete,del.dataset.id);});
  $('#examSearch').addEventListener('input',renderExams);$('#examStatusFilter').addEventListener('change',renderExams);$('#examCategoryFilter')?.addEventListener('change',renderExams);$('#applicationStatusFilter')?.addEventListener('change',renderExams);$('#syllabusExamFilter').addEventListener('change',renderSyllabus);$('#topicStatusFilter').addEventListener('change',renderSyllabus);$('#taskFilter').addEventListener('change',renderTasks);
  ['studyExamFilter','studySubjectFilter','studyRangeFilter'].forEach(id=>$(`#${id}`)?.addEventListener('change',renderStudy));
  ['insightsExamFilter','insightsRangeFilter'].forEach(id=>$(`#${id}`)?.addEventListener('change',renderInsights));
  [['dailyGoalInput','dailyHours'],['weeklyGoalInput','weeklyHours'],['monthlyGoalInput','monthlyHours']].forEach(([id,key])=>$(`#${id}`)?.addEventListener('change',e=>{const min=key==='dailyHours'?0.5:1,max=key==='dailyHours'?16:key==='weeklyHours'?100:300;data.settings.studyGoals[key]=Math.min(max,Math.max(min,Number(e.target.value)||min));save();renderStudy();renderInsights();renderOverview();toast('Study goal updated');}));
  document.addEventListener('change',e=>{const check=e.target.closest('[data-task-check]');if(check){const t=data.tasks.find(x=>x.id===check.dataset.taskCheck);if(t){t.status=check.checked?'Done':'Open';save();renderTasks();renderOverview();}}});
  $('#exportTop').addEventListener('click',exportBackup);$('#exportFull').addEventListener('click',exportBackup);
  $('#importButton').addEventListener('click',()=>$('#importFile').click());$('#importFile').addEventListener('change',e=>{if(e.target.files[0])importBackup(e.target.files[0]);e.target.value='';});
  $('#clearData').addEventListener('click',()=>{if(confirm('This will permanently delete all locally saved exams, topics, study logs, Pomodoro history, mocks and tasks. Have you exported a backup?')){data={exams:[],topics:[],study:[],mocks:[],tasks:[],settings:{reminderLeadDays:[14,7,3,1,0],browserNotifications:false,studyGoals:{dailyHours:4,weeklyHours:28,monthlyHours:120}},notificationHistory:[]};localStorage.setItem('preppilot_pomodoro_v1',JSON.stringify({sessions:[],plannedTasks:[],timer:{mode:'focus',cycle:1,totalSeconds:1500,remainingSeconds:1500,running:false,endsAt:null,phaseId:`reset-${Date.now()}`,subject:'',note:'',examId:'',activeTaskId:''},preferences:{notifyOnFinish:true,soundOnFinish:true,soundType:'bell',soundVolume:100,autoStartBreak:false,autoStartFocus:false},planning:{selectedExamId:''}}));localStorage.setItem('preppilot_advanced_v3',JSON.stringify({settings:{reminderLeadDays:[14,7,3,1,0],browserNotifications:false},notificationHistory:[]}));save();render();window.dispatchEvent(new CustomEvent('preppilot:pomodoro-imported'));toast('Local data cleared');}});
  $('#exportStudyCsv').addEventListener('click',()=>exportCSV('study'));$('#exportMocksCsv').addEventListener('click',()=>exportCSV('mocks'));
  $$('[data-csv]').forEach(b=>b.addEventListener('click',()=>exportCSV(b.dataset.csv)));
  // Public bridge for completed focus blocks. Pomodoro history is reconciled
  // into the Study Log on startup, after cloud imports, and at each completion.
  window.preppilotGetExams = () => data.exams.map(e => ({ id:e.id, name:e.name, category:e.category||'' }));
  window.preppilotAddPomodoroStudyLog = entry => {
    if (!entry || !entry.id) return { added:false, reason:'missing-session-id' };
    const added = reconcilePomodoroStudyLogs([entry]);
    if (added) { render(); toast('Completed Pomodoro added to your Study log'); }
    return { added:added>0, reason:added?'added':'already-logged' };
  };
  window.addEventListener('preppilot:pomodoro-imported', () => {
    const added = reconcilePomodoroStudyLogs();
    if (added) { render(); toast(`${added} completed Pomodoro session${added===1?'':'s'} added to your Study log`); }
  });


  $('#todayLabel').textContent=new Date().toLocaleDateString('en-IN',{weekday:'short',day:'numeric',month:'short',year:'numeric'});
  reconcilePomodoroStudyLogs();
  if(!localStorage.getItem(STORAGE_KEY))save();render();
})();
