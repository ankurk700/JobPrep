/* PrepPilot Pomodoro v3.4
 * Uses an absolute end timestamp (not a decrementing counter), persists timer
 * state across reloads, and uses a dedicated worker as a background wake-up
 * helper. Browser notifications are delivered through the service worker when
 * available so they can appear while another tab/app is in front.
 */
(() => {
  'use strict';

  const KEY = 'preppilot_pomodoro_v1';
  const $ = (selector) => document.querySelector(selector);
  const today = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };
  const makeId = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`);
  const safe = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = (seconds) => {
    const value = Math.max(0, Math.ceil(seconds));
    return `${String(Math.floor(value / 60)).padStart(2, '0')}:${String(value % 60).padStart(2, '0')}`;
  };
  const focusMinutes = () => Number($('#pomoFocus')?.value || 25);
  const shortMinutes = () => Number($('#pomoShort')?.value || 5);
  const longMinutes = () => Number($('#pomoLong')?.value || 15);

  const defaultTimer = () => ({
    mode: 'focus', cycle: 1, totalSeconds: 25 * 60, remainingSeconds: 25 * 60,
    running: false, endsAt: null, phaseId: makeId(), subject: '', note: ''
  });
  const readStore = () => {
    try {
      const parsed = JSON.parse(localStorage.getItem(KEY) || '{}');
      const timer = parsed.timer && typeof parsed.timer === 'object' ? { ...defaultTimer(), ...parsed.timer } : defaultTimer();
      const preferences = parsed.preferences && typeof parsed.preferences === 'object'
        ? { notifyOnFinish: true, soundOnFinish: true, ...parsed.preferences }
        : { notifyOnFinish: true, soundOnFinish: true };
      return { sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [], timer, preferences };
    } catch (_) {
      return { sessions: [], timer: defaultTimer(), preferences: { notifyOnFinish: true, soundOnFinish: true } };
    }
  };

  let store = readStore();
  let timer = store.timer;
  let heartbeat = null;
  let worker = null;
  let audioContext = null;
  let bannerTimer = null;
  let originalTitle = document.title;

  const remainingNow = () => {
    if (!timer.running || !timer.endsAt) return Math.max(0, Number(timer.remainingSeconds) || 0);
    return Math.max(0, Math.ceil((timer.endsAt - Date.now()) / 1000));
  };

  const persist = () => {
    store.timer = timer;
    try {
      localStorage.setItem(KEY, JSON.stringify(store));
    } catch (_) {
      // Timer continues in memory if browser storage is unavailable/full.
      setStatus('Could not save timer state. Keep this tab open until the session ends.');
    }
  };

  const setStatus = (message) => {
    const el = $('#pomoNotificationStatus');
    if (el) el.textContent = message;
  };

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
    while (rows.some((row) => row.date === `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, '0')}-${String(cursor.getDate()).padStart(2, '0')}`)) {
      streak += 1;
      cursor.setDate(cursor.getDate() - 1);
    }
    $('#pomoStreak').textContent = `${streak} day${streak === 1 ? '' : 's'}`;

    const days = [];
    for (let i = 6; i >= 0; i -= 1) {
      const date = new Date();
      date.setDate(date.getDate() - i);
      const iso = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
      days.push({ iso, label: date.toLocaleDateString('en-IN', { weekday: 'short' }), minutes: rows.filter((row) => row.date === iso).reduce((sum, row) => sum + Number(row.minutes || 0), 0) });
    }
    const max = Math.max(1, ...days.map((day) => day.minutes));
    $('#pomoChart').innerHTML = days.map((day) => `<div class="chart-day"><span class="chart-value">${day.minutes ? `${day.minutes}m` : ''}</span><div class="chart-bar-bg"><div class="chart-bar" style="height:${Math.max(day.minutes ? 4 : 2, day.minutes / max * 100)}%"></div></div><span class="chart-label">${day.label}</span></div>`).join('');

    const history = [...rows].reverse().slice(0, 30);
    $('#pomoHistory').classList.toggle('empty-state', !history.length);
    $('#pomoHistory').innerHTML = history.length
      ? history.map((row) => `<div class="compact-item"><div><strong>${row.minutes} min focus · ${safe(row.subject || 'General study')}</strong><span>${safe(row.date)} · ${safe(row.note || 'Completed session')}</span></div><span class="compact-value">${new Date(row.at).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</span></div>`).join('')
      : 'No Pomodoros completed yet.';
  };

  const renderPreferences = () => {
    const notify = $('#pomoNotifyToggle');
    const sound = $('#pomoSoundToggle');
    if (notify) notify.checked = Boolean(store.preferences.notifyOnFinish);
    if (sound) sound.checked = Boolean(store.preferences.soundOnFinish);
    const permission = 'Notification' in window ? Notification.permission : 'unsupported';
    const permissionText = !store.preferences.notifyOnFinish ? 'System notifications are turned off for Pomodoro. In-page completion alerts remain available.'
      : permission === 'granted' ? 'Browser notifications are enabled. You will be alerted even when another tab is active.'
        : permission === 'denied' ? 'Notifications are blocked in browser settings. Allow them for this site to receive alerts.'
          : permission === 'unsupported' ? 'This browser does not support web notifications.'
            : 'Enable notifications to see an alert when a focus or break phase ends.';
    setStatus(permissionText);
  };

  const render = () => { renderTimer(); renderStats(); renderPreferences(); };

  const stopHeartbeat = () => {
    if (heartbeat) clearInterval(heartbeat);
    heartbeat = null;
    if (worker) worker.postMessage({ type: 'stop' });
  };

  const prepareAudio = () => {
    if (!store.preferences.soundOnFinish) return;
    try {
      const AudioCtor = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtor) return;
      if (!audioContext) audioContext = new AudioCtor();
      if (audioContext.state === 'suspended') audioContext.resume().catch(() => {});
    } catch (_) { /* Browser may not support Web Audio. */ }
  };

  const playChime = () => {
    if (!store.preferences.soundOnFinish) return;
    try {
      const AudioCtor = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtor) return;
      if (!audioContext) audioContext = new AudioCtor();
      if (audioContext.state === 'suspended') audioContext.resume().catch(() => {});
      const now = audioContext.currentTime;
      [660, 880, 990].forEach((frequency, index) => {
        const oscillator = audioContext.createOscillator();
        const gain = audioContext.createGain();
        oscillator.type = 'sine';
        oscillator.frequency.value = frequency;
        gain.gain.setValueAtTime(0.0001, now + index * 0.18);
        gain.gain.exponentialRampToValueAtTime(0.12, now + index * 0.18 + 0.025);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + index * 0.18 + 0.32);
        oscillator.connect(gain);
        gain.connect(audioContext.destination);
        oscillator.start(now + index * 0.18);
        oscillator.stop(now + index * 0.18 + 0.34);
      });
    } catch (_) {
      // Notifications remain available if the browser blocks background audio.
    }
  };

  const showSystemNotification = async (title, body, phaseId) => {
    if (!store.preferences.notifyOnFinish) return;
    if (!('Notification' in window) || Notification.permission !== 'granted') {
      setStatus('Timer alert shown in PrepPilot. Enable browser notifications for system alerts in other tabs.');
      return;
    }
    const options = {
      body,
      icon: './icon-192.png',
      badge: './icon-192.png',
      tag: `preppilot-pomodoro-${phaseId}`,
      renotify: true,
      data: { url: location.href }
    };
    try {
      // Persistent notifications work on mobile browsers too; the page-level
      // Notification constructor is retained only as a desktop fallback.
      if ('serviceWorker' in navigator && window.isSecureContext) {
        const registration = await navigator.serviceWorker.getRegistration();
        if (registration?.showNotification) {
          await registration.showNotification(title, options);
          return;
        }
      }
      new Notification(title, options);
    } catch (error) {
      setStatus(`Could not show system notification: ${error?.message || 'browser rejected it'}`);
    }
  };

  const showCompletionBanner = (title, body) => {
    const banner = $('#pomoCompletionAlert');
    if (banner) {
      banner.innerHTML = `<strong>${safe(title)}</strong><span>${safe(body)}</span>`;
      banner.hidden = false;
      clearTimeout(bannerTimer);
      bannerTimer = setTimeout(() => { banner.hidden = true; }, 12000);
    }
    const toast = $('#toast');
    if (toast) {
      toast.textContent = `${title} — ${body}`;
      toast.classList.add('show');
      setTimeout(() => toast.classList.remove('show'), 4200);
    }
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
    // This interval refreshes the display. The worker is an additional wake-up
    // path; both rely on the same absolute deadline so throttling cannot add time.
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
    // Re-read synchronously before writing. This prevents two open PrepPilot
    // tabs from recording/notifying the same completion twice.
    const latest = readStore();
    if (!latest.timer?.running || latest.timer.phaseId !== expectedPhaseId) return;
    store = latest;
    timer = store.timer;
    const completedMode = timer.mode;
    const completedId = timer.phaseId;
    const completedTotal = Number(timer.totalSeconds) || 0;

    timer.running = false;
    timer.endsAt = null;
    timer.remainingSeconds = 0;

    if (completedMode === 'focus') {
      store.sessions.push({
        id: makeId(), date: today(), at: new Date().toISOString(), minutes: Math.round(completedTotal / 60),
        subject: $('#pomoSubject')?.value || timer.subject || 'General study',
        note: $('#pomoNote')?.value || timer.note || ''
      });
    }
    advanceToNextPhase(completedMode);
    persist();
    stopHeartbeat();
    render();

    const title = completedMode === 'focus' ? 'Focus session complete!' : 'Break complete!';
    const body = completedMode === 'focus'
      ? `You focused for ${Math.round(completedTotal / 60)} minutes. Your ${timer.mode === 'long' ? 'long' : 'short'} break is ready.`
      : 'Your break is over. Start the next focus session when you are ready.';
    showCompletionBanner(title, body);
    playChime();
    showSystemNotification(title, body, completedId);
  }

  const start = () => {
    if (timer.running) {
      if (remainingNow() <= 0) {
        completePhase(timer.phaseId);
        return;
      }
      timer.remainingSeconds = remainingNow();
      timer.running = false;
      timer.endsAt = null;
      persist();
      stopHeartbeat();
      renderTimer();
      return;
    }
    prepareAudio();
    const left = Math.max(1, remainingNow());
    timer.remainingSeconds = left;
    timer.endsAt = Date.now() + left * 1000;
    timer.running = true;
    timer.phaseId = makeId();
    timer.subject = $('#pomoSubject')?.value || timer.subject || '';
    timer.note = $('#pomoNote')?.value || timer.note || '';
    persist();
    startHeartbeat();
    renderTimer();
  };

  const reset = () => {
    stopHeartbeat();
    timer.mode = 'focus';
    timer.cycle = 1;
    timer.totalSeconds = focusMinutes() * 60;
    timer.remainingSeconds = timer.totalSeconds;
    timer.running = false;
    timer.endsAt = null;
    timer.phaseId = makeId();
    persist();
    renderTimer();
  };

  const skip = () => {
    stopHeartbeat();
    const oldMode = timer.mode;
    advanceToNextPhase(oldMode);
    persist();
    renderTimer();
  };

  // Dedicated worker helps keep the deadline watcher responsive when the tab
  // is backgrounded. It never decrements a counter; it checks the real clock.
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

  window.preppilotStartFocus = () => {
    stopHeartbeat();
    timer.mode = 'focus';
    timer.cycle = 1;
    timer.totalSeconds = focusMinutes() * 60;
    timer.remainingSeconds = timer.totalSeconds;
    timer.running = false;
    timer.endsAt = null;
    timer.phaseId = makeId();
    start();
    renderTimer();
  };

  ['pomoFocus', 'pomoShort', 'pomoLong'].forEach((id) => {
    $(`#${id}`)?.addEventListener('change', () => {
      if (timer.running) return;
      if (timer.mode === 'focus') timer.totalSeconds = focusMinutes() * 60;
      if (timer.mode === 'short') timer.totalSeconds = shortMinutes() * 60;
      if (timer.mode === 'long') timer.totalSeconds = longMinutes() * 60;
      timer.remainingSeconds = timer.totalSeconds;
      persist();
      renderTimer();
    });
  });

  $('#pomoNotifyToggle')?.addEventListener('change', (event) => {
    store.preferences.notifyOnFinish = event.target.checked;
    persist();
    renderPreferences();
  });
  $('#pomoSoundToggle')?.addEventListener('change', (event) => {
    store.preferences.soundOnFinish = event.target.checked;
    persist();
    if (event.target.checked) prepareAudio();
  });
  $('#pomoEnableNotifications')?.addEventListener('click', async () => {
    if (!('Notification' in window)) {
      setStatus('This browser does not support system notifications.');
      return;
    }
    try {
      const permission = await Notification.requestPermission();
      if (permission === 'granted') {
        setStatus('Notifications enabled. A system alert will appear when a focus or break phase ends.');
        await showSystemNotification('PrepPilot notifications enabled', 'You will be alerted when a Pomodoro phase finishes.', makeId());
      } else {
        setStatus(permission === 'denied' ? 'Notifications are blocked. Change this site permission in your browser settings.' : 'Notification permission was not granted.');
      }
    } catch (error) {
      setStatus(`Could not request notification permission: ${error?.message || 'unknown error'}`);
    }
  });

  $('#pomoExport')?.addEventListener('click', () => {
    const csv = ['date,at,minutes,subject,note', ...store.sessions.map((row) => [row.date, row.at, row.minutes, row.subject, row.note].map((value) => `"${String(value || '').replace(/"/g, '""')}"`).join(','))].join('\n');
    const anchor = document.createElement('a');
    anchor.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    anchor.download = 'preppilot-pomodoro.csv';
    anchor.click();
    URL.revokeObjectURL(anchor.href);
  });

  // Absolute-deadline calculation makes the remaining time correct after
  // background-tab throttling, sleep, tab switching, or a page refresh.
  document.addEventListener('visibilitychange', pulse);
  window.addEventListener('focus', pulse);
  window.addEventListener('pageshow', pulse);
  window.addEventListener('pagehide', () => { if (timer.running) { timer.remainingSeconds = remainingNow(); persist(); } });
  window.addEventListener('storage', (event) => {
    if (event.key !== KEY || !event.newValue) return;
    store = readStore();
    timer = store.timer;
    if (timer.running) startHeartbeat(); else stopHeartbeat();
    render();
  });

  // Restore an in-progress phase after refresh. If its deadline passed while
  // the page was closed, complete it once on the next open.
  if (timer.running && timer.endsAt) {
    if (timer.endsAt <= Date.now()) completePhase(timer.phaseId);
    else startHeartbeat();
  }
  render();
})();
