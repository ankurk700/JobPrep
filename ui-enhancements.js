/* PrepPilot v3.3 UI preferences, scrollable navigation and dashboard motivation. */
(() => {
  'use strict';
  const root = document.documentElement;
  const shell = document.querySelector('.app-shell');
  const themeKey = 'preppilot_theme_v1';
  const scaleKey = 'preppilot_text_scale_v2';
  const legacyScaleKey = 'preppilot_text_scale_v1';
  const sidebarKey = 'preppilot_sidebar_collapsed_v1';
  const $ = (selector) => document.querySelector(selector);
  const clampScale = (value) => Math.max(85, Math.min(130, Math.round(Number(value) / 5) * 5));

  function applyTheme(theme, persist = true) {
    const selected = theme === 'dark' ? 'dark' : 'light';
    root.dataset.theme = selected;
    if (persist) {
      try { localStorage.setItem(themeKey, selected); } catch (_) {}
    }
    const dark = selected === 'dark';
    const toggle = $('#themeToggle');
    const icon = $('#themeToggleIcon');
    const label = $('#themeToggleLabel');
    if (icon) icon.textContent = dark ? '☀' : '☾';
    if (label) label.textContent = dark ? 'Light mode' : 'Dark mode';
    if (toggle) {
      const next = dark ? 'light' : 'dark';
      toggle.setAttribute('aria-label', `Switch to ${next} mode`);
      toggle.setAttribute('title', `Switch to ${next} mode`);
      toggle.setAttribute('aria-pressed', String(dark));
    }
    document.querySelectorAll('[data-theme-choice]').forEach((button) => {
      const active = button.dataset.themeChoice === selected;
      button.classList.toggle('active', active);
      button.setAttribute('aria-pressed', String(active));
    });
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', dark ? '#0d1421' : '#f3f5fa');
  }

  function applyTextScale(value, persist = true) {
    const selected = clampScale(value);
    root.dataset.textScale = String(selected);
    root.style.setProperty('--pp-display-scale', String(selected / 100));
    const slider = $('#textScaleInput');
    const output = $('#textScaleValue');
    if (slider) slider.value = String(selected);
    if (output) output.textContent = `${selected}%`;
    $('#textSizeDown')?.toggleAttribute('disabled', selected <= 85);
    $('#textSizeUp')?.toggleAttribute('disabled', selected >= 130);
    if (persist) {
      try {
        localStorage.setItem(scaleKey, String(selected));
        // Keep the previous preference key readable by older cached app versions.
        localStorage.setItem(legacyScaleKey, selected === 100 ? 'normal' : 'large');
      } catch (_) {}
    }
  }

  function applySidebar(collapsed, persist = true) {
    if (!shell) return;
    const compact = Boolean(collapsed) && window.matchMedia('(min-width: 821px)').matches;
    shell.classList.toggle('sidebar-collapsed', compact);
    const button = $('#sidebarCollapse');
    if (button) {
      button.textContent = compact ? '⇥' : '⇤';
      button.setAttribute('aria-label', compact ? 'Expand sidebar' : 'Collapse sidebar');
      button.setAttribute('title', compact ? 'Expand sidebar' : 'Collapse sidebar');
      button.setAttribute('aria-expanded', String(!compact));
    }
    if (persist) {
      try { localStorage.setItem(sidebarKey, compact ? '1' : '0'); } catch (_) {}
    }
  }

  let preferredTheme = 'light';
  let preferredScale = 100;
  let preferredSidebar = false;
  try {
    preferredTheme = localStorage.getItem(themeKey) || root.dataset.theme || 'light';
    const savedScale = localStorage.getItem(scaleKey);
    if (savedScale) preferredScale = Number.parseInt(savedScale, 10) || 100;
    else {
      const legacy = localStorage.getItem(legacyScaleKey) || 'normal';
      preferredScale = legacy === 'large' ? 110 : 100;
    }
    preferredSidebar = localStorage.getItem(sidebarKey) === '1';
  } catch (_) {}

  applyTheme(preferredTheme, false);
  applyTextScale(preferredScale, false);
  applySidebar(preferredSidebar, false);

  $('#themeToggle')?.addEventListener('click', () => {
    applyTheme(root.dataset.theme === 'dark' ? 'light' : 'dark');
  });
  document.querySelectorAll('[data-theme-choice]').forEach((button) => {
    button.addEventListener('click', () => applyTheme(button.dataset.themeChoice));
  });
  $('#textScaleInput')?.addEventListener('input', (event) => applyTextScale(event.target.value));
  $('#textSizeDown')?.addEventListener('click', () => applyTextScale(Number($('#textScaleInput')?.value || 100) - 5));
  $('#textSizeUp')?.addEventListener('click', () => applyTextScale(Number($('#textScaleInput')?.value || 100) + 5));
  $('#resetTextScale')?.addEventListener('click', () => applyTextScale(100));

  $('#sidebarCollapse')?.addEventListener('click', () => {
    applySidebar(!shell?.classList.contains('sidebar-collapsed'));
  });
  window.addEventListener('resize', () => {
    if (!window.matchMedia('(min-width: 821px)').matches) {
      shell?.classList.remove('sidebar-collapsed');
    } else {
      let shouldCollapse = false;
      try { shouldCollapse = localStorage.getItem(sidebarKey) === '1'; } catch (_) {}
      applySidebar(shouldCollapse, false);
    }
  });

  const quotes = [
    'Your next focused step matters more than yesterday’s missed plan.',
    'A mock test is feedback, not a verdict. Learn, adjust and return stronger.',
    'The syllabus is conquered one topic at a time.',
    'Consistency is built by showing up on ordinary days.',
    'You do not need a perfect study day. You need a useful next 25 minutes.',
    'Small sessions, repeated with intent, become serious preparation.',
    'Measure your progress against your previous attempt, not somebody else’s timeline.',
    'Every difficult question you review is a weakness becoming an advantage.',
    'A calm plan and steady execution beat last-minute panic.',
    'You are allowed to start again today. Start with one task.',
    'Preparation is not one big leap. It is a series of deliberate steps.',
    'Protect your focus. Your future is built in the hours nobody sees.'
  ];
  let lastQuoteIndex = -1;
  function showRandomQuote() {
    const quoteText = $('#dailyQuoteText');
    if (!quoteText) return;
    let index = Math.floor(Math.random() * quotes.length);
    if (quotes.length > 1) {
      while (index === lastQuoteIndex) index = Math.floor(Math.random() * quotes.length);
    }
    lastQuoteIndex = index;
    quoteText.textContent = quotes[index];
    const source = $('#dailyQuoteSource');
    if (source) source.textContent = 'A PrepPilot daily reminder';
    const status = $('#quoteActionStatus');
    if (status) status.textContent = 'A new motivational reminder is displayed.';
  }
  $('#newDailyQuote')?.addEventListener('click', showRandomQuote);
  showRandomQuote();

  $('#copyDailyQuote')?.addEventListener('click', async () => {
    const text = $('#dailyQuoteText')?.textContent?.trim();
    if (!text) return;
    const status = $('#quoteActionStatus');
    try {
      await navigator.clipboard.writeText(`“${text}” — PrepPilot`);
      if (status) status.textContent = 'Quote copied to clipboard.';
    } catch (_) {
      const helper = document.createElement('textarea');
      helper.value = `“${text}” — PrepPilot`;
      helper.setAttribute('readonly', '');
      helper.style.position = 'fixed';
      helper.style.opacity = '0';
      document.body.appendChild(helper);
      helper.select();
      let copied = false;
      try { copied = document.execCommand('copy'); } catch (_) {}
      helper.remove();
      if (status) status.textContent = copied ? 'Quote copied to clipboard.' : 'Clipboard access is unavailable in this browser.';
    }
  });

  $('#quoteStartPomodoro')?.addEventListener('click', () => {
    document.querySelector('.nav-item[data-view="pomodoro"]')?.click();
    window.preppilotStartFocus?.();
  });
})();
