/* PrepPilot v3.2 UI preferences: theme, text scale and collapsible desktop navigation. */
(() => {
  'use strict';
  const root = document.documentElement;
  const shell = document.querySelector('.app-shell');
  const themeKey = 'preppilot_theme_v1';
  const scaleKey = 'preppilot_text_scale_v1';
  const sidebarKey = 'preppilot_sidebar_collapsed_v1';
  const $ = (selector) => document.querySelector(selector);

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

  function applyTextScale(scale, persist = true) {
    const selected = scale === 'large' ? 'large' : 'normal';
    root.dataset.textScale = selected;
    if (persist) {
      try { localStorage.setItem(scaleKey, selected); } catch (_) {}
    }
    document.querySelectorAll('[data-text-scale]').forEach((button) => {
      const active = button.dataset.textScale === selected;
      button.classList.toggle('active', active);
      button.setAttribute('aria-pressed', String(active));
    });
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
  let preferredScale = 'normal';
  let preferredSidebar = false;
  try {
    preferredTheme = localStorage.getItem(themeKey) || root.dataset.theme || 'light';
    preferredScale = localStorage.getItem(scaleKey) || root.dataset.textScale || 'normal';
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
  document.querySelectorAll('[data-text-scale]').forEach((button) => {
    button.addEventListener('click', () => applyTextScale(button.dataset.textScale));
  });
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
})();
