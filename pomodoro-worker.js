/* Background deadline watcher for PrepPilot Pomodoro. */
let intervalId = null;
let activePhaseId = null;
let activeEndAt = null;

function stopWatcher() {
  if (intervalId !== null) clearInterval(intervalId);
  intervalId = null;
  activePhaseId = null;
  activeEndAt = null;
}

function checkDeadline() {
  if (!activePhaseId || !activeEndAt) return;
  const remaining = Math.max(0, Math.ceil((activeEndAt - Date.now()) / 1000));
  postMessage({ type: 'tick', remaining, phaseId: activePhaseId });
  if (remaining <= 0) {
    const phaseId = activePhaseId;
    stopWatcher();
    postMessage({ type: 'complete', phaseId });
  }
}

onmessage = (event) => {
  const message = event.data || {};
  if (message.type === 'stop') {
    stopWatcher();
    return;
  }
  if (message.type === 'start' && Number.isFinite(Number(message.endsAt)) && message.phaseId) {
    stopWatcher();
    activePhaseId = String(message.phaseId);
    activeEndAt = Number(message.endsAt);
    intervalId = setInterval(checkDeadline, 500);
    checkDeadline();
  }
};
