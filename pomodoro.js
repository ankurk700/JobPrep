/* PrepPilot Pomodoro v3.5
 * Absolute-deadline timer, configurable finish sounds, automatic phase starts,
 * exam-linked subject plans, and idempotent Study-log integration.
 */
(() => {
  'use strict';

  const KEY = 'preppilot_pomodoro_v1';
  const $ = (selector) => document.querySelector(selector);
  const today = (date = new Date()) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  const makeId = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`);
  const safe = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = (seconds) => {
    const value = Math.max(0, Math.ceil(seconds));
    return `${String(Math.floor(value / 60)).padStart(2, '0')}:${String(value % 60).padStart(2, '0')}`;
  };
  const focusMinutes = () => Number($('#pomoFocus')?.value || 25);
  const shortMinutes = () => Number($('#pomoShort')?.value || 5);
  const longMinutes = () => Number($('#pomoLong')?.value || 15);
  const defaultPreferences = () => ({
    notifyOnFinish: true, soundOnFinish: true, soundType: 'bell', soundVolume: 100,
    autoStartBreak: false, autoStartFocus: false
  });
  const defaultTimer = () => ({
    mode: 'focus', cycle: 1, totalSeconds: 25 * 60, remainingSeconds: 25 * 60,
    running: false, endsAt: null, phaseId: makeId(), subject: '', note: '',
    examId: '', activeTaskId: ''
  });

  const readStore = () => {
    try {
      const parsed = JSON.parse(localStorage.getItem(KEY) || '{}');
      const timer = parsed.timer && typeof parsed.timer === 'object' ? { ...defaultTimer(), ...parsed.timer } : defaultTimer();
      return {
        sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
        timer,
        preferences: { ...defaultPreferences(), ...(parsed.preferences || {}) },
        plannedTasks: Array.isArray(parsed.plannedTasks) ? parsed.plannedTasks : [],
        planning: { selectedExamId: '', ...(parsed.planning || {}) }
      };
    } catch (_) {
      return { sessions: [], timer: defaultTimer(), preferences: defaultPreferences(), plannedTasks: [], planning: { selectedExamId: '' } };
    }
  };

  let store = readStore();
  let timer = store.timer;
  let heartbeat = null;
  let worker = null;
  let audioContext = null;
  let bannerTimer = null;
  const originalTitle = document.title;

  const remainingNow = () => {
    if (!timer.running || !timer.endsAt) return Math.max(0, Number(timer.remainingSeconds) || 0);
    return Math.max(0, Math.ceil((timer.endsAt - Date.now()) / 1000));
  };

  const persist = () => {
    store.timer = timer;
    try { localStorage.setItem(KEY, JSON.stringify(store)); }
    catch (_) { setStatus('Could not save Pomodoro data. Export a backup and check browser storage.'); }
  };

  const setStatus = (message) => {
    const el = $('#pomoNotificationStatus');
    if (el) el.textContent = message;
  };

  const examRecords = () => {
    if (typeof window.preppilotGetExams === 'function') return window.preppilotGetExams();
    try { return JSON.parse(localStorage.getItem('preppilot_data_v1') || '{}').exams || []; }
    catch (_) { return []; }
  };
  const examName = (id) => examRecords().find((exam) => exam.id === id)?.name || 'Unassigned exam';
  const selectedExamId = () => store.planning.selectedExamId || '';
  const activeTask = () => store.plannedTasks.find((task) => task.id === timer.activeTaskId) || null;

  const renderTimer = () => {
    const clock = $('#pomoClock');
    if (!clock) return;
    const left = remainingNow();
    timer.remainingSeconds = left;
    clock.textContent = fmt(left);
    $('#pomoMode').textContent = timer.mode === 'focus' ? 'FOCUS SESSION' : timer.mode === 'short' ? 'SHORT BREAK' : 'LONG BREAK';
    $('#pomoProgress').style.width = `${Math.max(0, Math.min(100, (1 - left / Math.max(1, timer.totalSeconds)) * 100))}%`;
    $('#pomoStart').textContent = timer.running ? 'Pause' : (left < timer.totalSeconds ? 'Resume' : `Start ${timer.mode === 'focus' ? 'focus' : 'break'}`);
    $('#pomoCycle').textContent = `Cycle ${timer.cycle} of 4`;
    const task = activeTask();
    const context = $('#pomoActiveContext');
    if (context) context.textContent = timer.mode === 'focus'
      ? `${examName(timer.examId)} · ${task ? `${task.subject}${task.title ? ` — ${task.title}` : ''}` : (timer.subject || 'General focus')}`
      : `${timer.mode === 'long' ? 'Long break' : 'Short break'} · ${timer.subject || 'Recharge before the next block'}`;
    document.title = timer.running ? `${fmt(left)} · PrepPilot` : originalTitle;
  };

  const renderStats = () => {
    const rows = store.sessions;
    const dayRows = rows.filter((row) => row.date === today());
    const totalMinutes = dayRows.reduce((sum, row) => sum + Number(row.minutes || 0), 0);
    $('#pomoTodayCount').textContent = dayRows.length;
    $('#pomoTodayHours').textContent = totalMinutes >= 60 ? `${(totalMinutes / 60).toFixed(1)} hr` : `${totalMinutes} min`;
    $('#pomoAllCount').textContent = rows.length;

    let streak = 0;
    const cursor = new Date();
    while (rows.some((row) => row.date === today(cursor))) {
      streak += 1;
      cursor.setDate(cursor.getDate() - 1);
    }
    $('#pomoStreak').textContent = `${streak} day${streak === 1 ? '' : 's'}`;

    const days = [];
    for (let i = 6; i >= 0; i -= 1) {
      const date = new Date(); date.setDate(date.getDate() - i);
      const iso = today(date);
      days.push({ iso, label: date.toLocaleDateString('en-IN', { weekday: 'short' }), minutes: rows.filter((row) => row.date === iso).reduce((sum, row) => sum + Number(row.minutes || 0), 0) });
    }
    const max = Math.max(1, ...days.map((day) => day.minutes));
    $('#pomoChart').innerHTML = days.map((day) => `<div class="chart-day"><span class="chart-value">${day.minutes ? `${day.minutes}m` : ''}</span><div class="chart-bar-bg"><div class="chart-bar" style="height:${Math.max(day.minutes ? 4 : 2, day.minutes / max * 100)}%"></div></div><span class="chart-label">${day.label}</span></div>`).join('');

    const history = [...rows].reverse().slice(0, 40);
    $('#pomoHistory').classList.toggle('empty-state', !history.length);
    $('#pomoHistory').innerHTML = history.length
      ? history.map((row) => `<div class="compact-item"><div><strong>${row.minutes} min · ${safe(row.subject || 'General study')}</strong><span>${safe(row.examName || examName(row.examId))}${row.taskTitle ? ` · ${safe(row.taskTitle)}` : ''} · ${safe(row.date)}${row.note ? ` · ${safe(row.note)}` : ''}</span></div><span class="compact-value">${new Date(row.at).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</span></div>`).join('')
      : 'No Pomodoros completed yet.';
  };

  const renderPreferences = () => {
    const setChecked = (id, value) => { const el = $(`#${id}`); if (el) el.checked = Boolean(value); };
    setChecked('pomoNotifyToggle', store.preferences.notifyOnFinish);
    setChecked('pomoSoundToggle', store.preferences.soundOnFinish);
    setChecked('pomoAutoBreak', store.preferences.autoStartBreak);
    setChecked('pomoAutoFocus', store.preferences.autoStartFocus);
    const soundType = $('#pomoSoundType'); if (soundType) soundType.value = store.preferences.soundType || 'bell';
    const volume = $('#pomoSoundVolume'); if (volume) volume.value = Number(store.preferences.soundVolume ?? 100);
    const volumeLabel = $('#pomoVolumeValue'); if (volumeLabel) volumeLabel.textContent = `${Number(store.preferences.soundVolume ?? 100)}%`;
    const permission = 'Notification' in window ? Notification.permission : 'unsupported';
    const permissionText = !store.preferences.notifyOnFinish ? 'System notifications are turned off. In-page completion alerts remain available.'
      : permission === 'granted' ? 'Browser notifications are enabled. They can appear while another tab is active.'
        : permission === 'denied' ? 'Notifications are blocked in browser settings. Allow them for this site to receive alerts.'
          : permission === 'unsupported' ? 'This browser does not support web notifications.'
            : 'Enable notifications to see an alert when a focus or break phase ends.';
    setStatus(permissionText);
  };

  const renderPlan = () => {
    const select = $('#pomoExamSelect');
    const addButton = $('#pomoAddTask');
    if (!select) return;
    const exams = examRecords();
    let selected = selectedExamId();
    if (!exams.some((exam) => exam.id === selected)) selected = exams[0]?.id || '';
    const previousSelection = store.planning.selectedExamId || '';
    store.planning.selectedExamId = selected;
    if (selected !== previousSelection) persist();
    select.innerHTML = exams.length
      ? exams.map((exam) => `<option value="${safe(exam.id)}">${safe(exam.name)}</option>`).join('')
      : '<option value="">Add an exam in Exam tracker first</option>';
    select.value = selected;
    if (addButton) addButton.disabled = !selected;
    const tasks = store.plannedTasks.filter((task) => task.examId === selected);
    const completed = tasks.reduce((sum, task) => sum + Number(task.completedPomodoros || 0), 0);
    const allocated = tasks.reduce((sum, task) => sum + Number(task.targetPomodoros || 0), 0);
    $('#pomoPlanDone').textContent = completed;
    $('#pomoPlanAllocated').textContent = allocated;
    $('#pomoPlanRemaining').textContent = Math.max(0, allocated - completed);
    $('#pomoTaskCount').textContent = `${tasks.length} task${tasks.length === 1 ? '' : 's'}`;
    const list = $('#pomoTaskList');
    if (!tasks.length) {
      list.innerHTML = '<div class="task-empty">No focus tasks for this exam yet. Add a subject and allocate a few Pomodoros above.</div>';
      return;
    }
    list.innerHTML = tasks.map((task) => {
      const target = Math.max(1, Number(task.targetPomodoros) || 1);
      const done = Number(task.completedPomodoros) || 0;
      const pct = Math.min(100, done / target * 100);
      const isActive = timer.activeTaskId === task.id;
      return `<article class="pomo-task-card ${isActive ? 'is-active' : ''}">
        <div class="pomo-task-copy"><div class="pomo-task-title"><strong>${safe(task.subject)}</strong>${task.title ? `<span>${safe(task.title)}</span>` : ''}${isActive ? '<em>Current task</em>' : ''}</div><div class="pomo-task-progress"><span style="width:${pct}%"></span></div><small>${done} of ${target} Pomodoros completed · ${Math.max(0, target - done)} remaining</small></div>
        <div class="pomo-task-actions"><button class="btn btn-primary btn-small" data-pomo-task-start="${safe(task.id)}" ${timer.running ? 'disabled' : ''}>${isActive ? 'Continue task' : 'Start'}</button><button class="icon-action" data-pomo-task-delete="${safe(task.id)}" ${timer.running && isActive ? 'disabled title="Pause the active timer before removing this task"' : 'title="Remove task"'}>×</button></div>
      </article>`;
    }).join('');
  };

  const render = () => { renderTimer(); renderStats(); renderPreferences(); renderPlan(); };

  const stopHeartbeat = () => {
    if (heartbeat) clearInterval(heartbeat);
    heartbeat = null;
    if (worker) worker.postMessage({ type: 'stop' });
  };

  const prepareAudio = async (force = false) => {
    if (!force && !store.preferences.soundOnFinish) return false;
    try {
      const AudioCtor = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtor) return false;
      if (!audioContext) audioContext = new AudioCtor();
      if (audioContext.state === 'suspended') await audioContext.resume();
      return audioContext.state === 'running';
    } catch (_) { return false; }
  };

  const playChime = async (force = false) => {
    if (!force && !store.preferences.soundOnFinish) return;
    try {
      const ready = await prepareAudio(force);
      if (!ready || !audioContext) { setStatus('Sound is blocked by the browser until you interact with the page. Use Test sound to unlock it.'); return; }
      const ctx = audioContext;
      const startAt = ctx.currentTime + 0.03;
      const volume = Math.max(0.1, Math.min(1, Number(store.preferences.soundVolume ?? 85) / 100));
      const master = ctx.createGain(); master.gain.setValueAtTime(volume, startAt); master.connect(ctx.destination);
      const tone = (frequency, offset, duration, wave = 'sine', peak = 0.78, decay = 0.12) => {
        const osc = ctx.createOscillator(); const env = ctx.createGain();
        osc.type = wave; osc.frequency.setValueAtTime(frequency, startAt + offset);
        env.gain.setValueAtTime(0.0001, startAt + offset);
        env.gain.exponentialRampToValueAtTime(Math.max(0.001, peak), startAt + offset + 0.018);
        env.gain.exponentialRampToValueAtTime(0.0001, startAt + offset + duration);
        osc.connect(env); env.connect(master); osc.start(startAt + offset); osc.stop(startAt + offset + duration + 0.03);
      };
      const kind = store.preferences.soundType || 'bell';
      if (kind === 'digital') {
        [[880,0],[660,0.22],[880,0.44],[1100,0.66]].forEach(([f,t]) => tone(f,t,0.16,'square',0.72));
      } else if (kind === 'chime') {
        [[659,0],[784,0.22],[988,0.44],[1175,0.72]].forEach(([f,t]) => tone(f,t,0.52,'triangle',0.72,0.25));
      } else if (kind === 'alarm') {
        for (let i=0;i<6;i++) tone(i%2 ? 660 : 990, i*0.24, 0.19, 'square', 0.78);
      } else {
        // Layered bright bell with a longer tail; the master volume is user-adjustable.
        [[880,0,1.25,0.58],[1320,0,1.05,0.38],[1760,0.015,0.82,0.22],[1046,0.58,1.1,0.48],[1568,0.58,0.9,0.28]].forEach(([f,t,d,v]) => tone(f,t,d,'sine',v,0.35));
      }
      setTimeout(() => { try { master.disconnect(); } catch (_) {} }, 2400);
    } catch (_) { setStatus('Could not play the completion sound. Browser audio may be unavailable.'); }
  };

  const showSystemNotification = async (title, body, phaseId) => {
    if (!store.preferences.notifyOnFinish) return;
    if (!('Notification' in window) || Notification.permission !== 'granted') {
      setStatus('Timer alert shown in PrepPilot. Enable browser notifications for system alerts in other tabs.');
      return;
    }
    const options = { body, icon: './icon-192.png', badge: './icon-192.png', tag: `preppilot-pomodoro-${phaseId}`, renotify: true, data: { url: location.href } };
    try {
      if ('serviceWorker' in navigator && window.isSecureContext) {
        const registration = await navigator.serviceWorker.getRegistration();
        if (registration?.showNotification) { await registration.showNotification(title, options); return; }
      }
      new Notification(title, options);
    } catch (error) { setStatus(`Could not show system notification: ${error?.message || 'browser rejected it'}`); }
  };

  const showCompletionBanner = (title, body) => {
    const banner = $('#pomoCompletionAlert');
    if (banner) {
      banner.innerHTML = `<strong>${safe(title)}</strong><span>${safe(body)}</span>`;
      banner.hidden = false;
      clearTimeout(bannerTimer);
      bannerTimer = setTimeout(() => { banner.hidden = true; }, 14000);
    }
    const toast = $('#toast');
    if (toast) { toast.textContent = `${title} — ${body}`; toast.classList.add('show'); setTimeout(() => toast.classList.remove('show'), 4500); }
  };

  const pulse = () => {
    if (!timer.running) return;
    const left = remainingNow();
    renderTimer();
    if (left <= 0) completePhase(timer.phaseId);
  };

  const startHeartbeat = () => {
    stopHeartbeat();
    if (!timer.running || !timer.endsAt) return;
    if (worker) worker.postMessage({ type: 'start', endsAt: timer.endsAt, phaseId: timer.phaseId });
    heartbeat = setInterval(pulse, 500);
    pulse();
  };

  const advanceToNextPhase = (completedMode) => {
    if (completedMode === 'focus') {
      timer.mode = timer.cycle === 4 ? 'long' : 'short';
      timer.totalSeconds = (timer.cycle === 4 ? longMinutes() : shortMinutes()) * 60;
    } else {
      timer.mode = 'focus';
      timer.cycle = timer.cycle >= 4 ? 1 : timer.cycle + 1;
      timer.totalSeconds = focusMinutes() * 60;
    }
    timer.remainingSeconds = timer.totalSeconds;
    timer.running = false;
    timer.endsAt = null;
    timer.phaseId = makeId();
  };

  function completePhase(expectedPhaseId) {
    const latest = readStore();
    if (!latest.timer?.running || latest.timer.phaseId !== expectedPhaseId || (latest.timer.endsAt && latest.timer.endsAt > Date.now())) return;
    store = latest; timer = store.timer;
    const completedMode = timer.mode;
    const completedId = timer.phaseId;
    const completedTotal = Number(timer.totalSeconds) || 0;
    const completedAt = new Date(timer.endsAt || Date.now());
    const task = completedMode === 'focus' ? activeTask() : null;
    let completedSession = null;

    timer.running = false;
    timer.endsAt = null;
    timer.remainingSeconds = 0;

    if (completedMode === 'focus') {
      completedSession = {
        id: makeId(), date: today(completedAt), at: completedAt.toISOString(),
        minutes: Math.round(completedTotal / 60), examId: timer.examId || task?.examId || '',
        examName: examName(timer.examId || task?.examId || ''),
        subject: task?.subject || $('#pomoSubject')?.value || timer.subject || 'General study',
        taskId: task?.id || '', taskTitle: task?.title || $('#pomoNote')?.value || timer.note || '',
        note: task?.title || $('#pomoNote')?.value || timer.note || ''
      };
      store.sessions.push(completedSession);
      if (task) {
        task.completedPomodoros = Number(task.completedPomodoros || 0) + 1;
        task.status = task.completedPomodoros >= Number(task.targetPomodoros || 1) ? 'Completed' : 'In progress';
        if (task.status === 'Completed' && timer.activeTaskId === task.id) {
          timer.activeTaskId = ''; timer.subject = ''; timer.note = '';
          if ($('#pomoSubject')) $('#pomoSubject').value = '';
          if ($('#pomoNote')) $('#pomoNote').value = '';
        }
      }
    }

    advanceToNextPhase(completedMode);
    const autoStart = completedMode === 'focus' ? store.preferences.autoStartBreak : store.preferences.autoStartFocus;
    if (autoStart) {
      timer.running = true;
      timer.remainingSeconds = timer.totalSeconds;
      timer.endsAt = Date.now() + timer.totalSeconds * 1000;
      timer.phaseId = makeId();
    }
    stopHeartbeat();
    persist();

    if (completedSession && typeof window.preppilotAddPomodoroStudyLog === 'function') {
      // The main app de-duplicates this bridge using sourcePomodoroSessionId.
      window.preppilotAddPomodoroStudyLog(completedSession);
    }

    render();
    const title = completedMode === 'focus' ? 'Focus session complete!' : 'Break complete!';
    const body = completedMode === 'focus'
      ? `You focused for ${Math.round(completedTotal / 60)} minutes${completedSession?.subject ? ` on ${completedSession.subject}` : ''}. ${autoStart ? 'Your break has started automatically.' : `Your ${timer.mode === 'long' ? 'long' : 'short'} break is ready.`}`
      : (autoStart ? 'Your next focus session has started automatically.' : 'Your break is over. Start the next focus session when you are ready.');
    showCompletionBanner(title, body);
    playChime();
    showSystemNotification(title, body, completedId);
    if (timer.running) startHeartbeat();
  }

  const start = () => {
    if (timer.running) {
      if (remainingNow() <= 0) { completePhase(timer.phaseId); return; }
      timer.remainingSeconds = remainingNow(); timer.running = false; timer.endsAt = null;
      persist(); stopHeartbeat(); renderTimer(); return;
    }
    prepareAudio();
    if (timer.mode === 'focus') {
      const task = activeTask();
      timer.examId = task?.examId || selectedExamId() || timer.examId || '';
      timer.subject = task?.subject || $('#pomoSubject')?.value || timer.subject || '';
      timer.note = task?.title || $('#pomoNote')?.value || timer.note || '';
    }
    const left = Math.max(1, remainingNow());
    timer.remainingSeconds = left; timer.endsAt = Date.now() + left * 1000; timer.running = true; timer.phaseId = makeId();
    persist(); startHeartbeat(); renderTimer();
  };

  const startPlannedTask = (taskId) => {
    if (timer.running) { setStatus('Pause the current timer before switching to another planned task.'); return; }
    const task = store.plannedTasks.find((row) => row.id === taskId);
    if (!task) return;
    store.planning.selectedExamId = task.examId;
    if (timer.activeTaskId === task.id && timer.mode === 'focus' && timer.remainingSeconds > 0 && timer.remainingSeconds < timer.totalSeconds) {
      timer.examId = task.examId; timer.subject = task.subject; timer.note = task.title || '';
      $('#pomoSubject').value = task.subject; $('#pomoNote').value = task.title || '';
      persist(); renderPlan(); start(); render();
      return;
    }
    timer.mode = 'focus'; timer.totalSeconds = focusMinutes() * 60; timer.remainingSeconds = timer.totalSeconds;
    timer.running = false; timer.endsAt = null; timer.phaseId = makeId();
    timer.activeTaskId = task.id; timer.examId = task.examId; timer.subject = task.subject; timer.note = task.title || '';
    $('#pomoSubject').value = task.subject; $('#pomoNote').value = task.title || '';
    persist(); renderPlan(); start(); render();
  };

  const reset = () => {
    stopHeartbeat(); timer.mode = 'focus'; timer.cycle = 1; timer.totalSeconds = focusMinutes() * 60;
    timer.remainingSeconds = timer.totalSeconds; timer.running = false; timer.endsAt = null; timer.phaseId = makeId();
    timer.activeTaskId = ''; persist(); render();
  };

  const skip = () => {
    if (timer.running && !confirm('Skip the current phase? An unfinished focus phase will not be added to your Study log.')) return;
    stopHeartbeat(); const oldMode = timer.mode; timer.running = false; timer.endsAt = null;
    advanceToNextPhase(oldMode); persist(); render();
  };

  // Worker is a supplementary wake-up path; all timing uses an absolute deadline.
  try {
    if (window.Worker) {
      worker = new Worker(new URL('./pomodoro-worker.js', document.baseURI));
      worker.onmessage = (event) => {
        if (event.data?.type === 'tick') pulse();
        if (event.data?.type === 'complete') completePhase(event.data.phaseId);
      };
      worker.onerror = () => { worker?.terminate(); worker = null; if (timer.running) startHeartbeat(); };
    }
  } catch (_) { worker = null; }

  $('#pomoStart')?.addEventListener('click', start);
  $('#pomoReset')?.addEventListener('click', reset);
  $('#pomoSkip')?.addEventListener('click', skip);

  $('#pomoTaskForm')?.addEventListener('submit', (event) => {
    event.preventDefault();
    const examId = selectedExamId();
    const subject = $('#pomoTaskSubject').value.trim();
    const title = $('#pomoTaskTitle').value.trim();
    const targetPomodoros = Math.max(1, Math.min(100, Number($('#pomoTaskTarget').value) || 1));
    if (!examId) { setStatus('Add an examination in Exam tracker before creating a focus plan.'); return; }
    if (!subject) { $('#pomoTaskSubject').focus(); return; }
    store.plannedTasks.push({ id:makeId(), examId, subject, title, targetPomodoros, completedPomodoros:0, status:'Planned', createdAt:new Date().toISOString() });
    persist(); $('#pomoTaskTitle').value = ''; $('#pomoTaskTarget').value = '4'; renderPlan();
    setStatus(`Added ${subject}${title ? ` · ${title}` : ''} to ${examName(examId)}.`);
  });

  $('#pomoExamSelect')?.addEventListener('change', (event) => {
    store.planning.selectedExamId = event.target.value;
    persist(); renderPlan();
  });

  $('#pomoTaskList')?.addEventListener('click', (event) => {
    const startButton = event.target.closest('[data-pomo-task-start]');
    const deleteButton = event.target.closest('[data-pomo-task-delete]');
    if (startButton) startPlannedTask(startButton.dataset.pomoTaskStart);
    if (deleteButton) {
      const id = deleteButton.dataset.pomoTaskDelete;
      if (timer.running && timer.activeTaskId === id) { setStatus('Pause the active task before removing it.'); return; }
      if (!confirm('Remove this planned focus task? Completed Pomodoro history and Study-log entries will remain.')) return;
      store.plannedTasks = store.plannedTasks.filter((task) => task.id !== id);
      if (timer.activeTaskId === id) timer.activeTaskId = '';
      persist(); render();
    }
  });

  window.preppilotStartFocus = () => {
    stopHeartbeat(); timer.mode = 'focus'; timer.cycle = 1; timer.totalSeconds = focusMinutes() * 60;
    timer.remainingSeconds = timer.totalSeconds; timer.running = false; timer.endsAt = null; timer.phaseId = makeId();
    timer.activeTaskId = ''; start(); render();
  };

  ['pomoFocus', 'pomoShort', 'pomoLong'].forEach((id) => {
    $(`#${id}`)?.addEventListener('change', () => {
      if (timer.running) return;
      if (timer.mode === 'focus') timer.totalSeconds = focusMinutes() * 60;
      if (timer.mode === 'short') timer.totalSeconds = shortMinutes() * 60;
      if (timer.mode === 'long') timer.totalSeconds = longMinutes() * 60;
      timer.remainingSeconds = timer.totalSeconds; persist(); renderTimer();
    });
  });

  $('#pomoNotifyToggle')?.addEventListener('change', (event) => { store.preferences.notifyOnFinish = event.target.checked; persist(); renderPreferences(); });
  $('#pomoSoundToggle')?.addEventListener('change', (event) => { store.preferences.soundOnFinish = event.target.checked; persist(); if (event.target.checked) prepareAudio(); });
  $('#pomoSoundType')?.addEventListener('change', (event) => { store.preferences.soundType = event.target.value; persist(); });
  $('#pomoSoundVolume')?.addEventListener('input', (event) => {
    store.preferences.soundVolume = Number(event.target.value);
    $('#pomoVolumeValue').textContent = `${event.target.value}%`;
    persist();
  });
  $('#pomoTestSound')?.addEventListener('click', async () => { await prepareAudio(true); await playChime(true); });
  $('#pomoAutoBreak')?.addEventListener('change', (event) => { store.preferences.autoStartBreak = event.target.checked; persist(); });
  $('#pomoAutoFocus')?.addEventListener('change', (event) => { store.preferences.autoStartFocus = event.target.checked; persist(); });

  $('#pomoEnableNotifications')?.addEventListener('click', async () => {
    if (!('Notification' in window)) { setStatus('This browser does not support system notifications.'); return; }
    try {
      const permission = await Notification.requestPermission();
      if (permission === 'granted') {
        setStatus('Notifications enabled. A system alert will appear when a focus or break phase ends.');
        await showSystemNotification('PrepPilot notifications enabled', 'You will be alerted when a Pomodoro phase finishes.', makeId());
      } else setStatus(permission === 'denied' ? 'Notifications are blocked. Change this site permission in your browser settings.' : 'Notification permission was not granted.');
    } catch (error) { setStatus(`Could not request notification permission: ${error?.message || 'unknown error'}`); }
  });

  $('#pomoExport')?.addEventListener('click', () => {
    const cols = ['date','at','minutes','examName','subject','taskTitle','note'];
    const csv = [cols.join(','), ...store.sessions.map((row) => cols.map((key) => `"${String(row[key] ?? '').replace(/"/g, '""')}"`).join(','))].join('\n');
    const anchor = document.createElement('a'); anchor.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    anchor.download = 'preppilot-pomodoro.csv'; anchor.click(); URL.revokeObjectURL(anchor.href);
  });

  // Keep the Pomodoro exam picker updated when exams are added or edited elsewhere.
  window.addEventListener('preppilot:render', renderPlan);
  window.addEventListener('preppilot:pomodoro-imported', () => {
    store = readStore(); timer = store.timer;
    if (timer.running && timer.endsAt && timer.endsAt <= Date.now()) completePhase(timer.phaseId);
    else if (timer.running) startHeartbeat(); else stopHeartbeat();
    render();
  });
  document.addEventListener('visibilitychange', pulse);
  window.addEventListener('focus', pulse);
  window.addEventListener('pageshow', pulse);
  window.addEventListener('pagehide', () => { if (timer.running) { timer.remainingSeconds = remainingNow(); persist(); } });
  window.addEventListener('storage', (event) => {
    if (event.key !== KEY || !event.newValue) return;
    store = readStore(); timer = store.timer;
    if (timer.running) startHeartbeat(); else stopHeartbeat();
    render();
  });

  // A focus phase that expired while the page was away is completed once on restore.
  if (timer.running && timer.endsAt) {
    if (timer.endsAt <= Date.now()) completePhase(timer.phaseId);
    else startHeartbeat();
  }
  render();
})();
