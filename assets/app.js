(function () {
  const tabs = Array.from(document.querySelectorAll('[data-specimen-tab]'));
  const panels = Array.from(document.querySelectorAll('[data-specimen-panel]'));
  const stage = document.querySelector('[data-specimen-stage]');

  if (tabs.length && panels.length && stage) {
    const activateTab = (targetKey) => {
      stage.classList.add('is-switching');
      window.setTimeout(() => {
        tabs.forEach((btn) => {
          const isMatch = btn.getAttribute('data-specimen-tab') === targetKey;
          btn.setAttribute('aria-selected', isMatch ? 'true' : 'false');
        });
        panels.forEach((panel) => {
          const isMatch = panel.getAttribute('data-specimen-panel') === targetKey;
          panel.hidden = !isMatch;
        });
        stage.classList.remove('is-switching');
      }, 90);
    };

    tabs.forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.getAttribute('data-specimen-tab');
        if (key && btn.getAttribute('aria-selected') !== 'true') {
          activateTab(key);
        }
      });
    });
  }

  // Interactive Star & Redact toggles inside the Hero Exhibit Specimen
  document.querySelectorAll('[data-demo-star]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const row = btn.closest('.msg-row');
      if (!row) return;
      const pressed = btn.getAttribute('aria-pressed') === 'true';
      const next = !pressed;
      btn.setAttribute('aria-pressed', next ? 'true' : 'false');
      btn.textContent = next ? 'Starred' : 'Star';
      row.classList.toggle('is-starred', next);
      const flag = row.querySelector('[data-star-flag]');
      if (flag) flag.hidden = !next;
    });
  });

  document.querySelectorAll('[data-demo-redact]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const row = btn.closest('.msg-row');
      if (!row) return;
      const body = row.querySelector('[data-msg-body]');
      if (!body) return;
      const pressed = btn.getAttribute('aria-pressed') === 'true';
      const next = !pressed;
      btn.setAttribute('aria-pressed', next ? 'true' : 'false');
      btn.textContent = next ? 'Restore' : 'Redact';
      if (next) {
        body.setAttribute('data-orig-text', body.textContent || '');
        body.textContent = '[REDACTED]';
        body.classList.add('is-redacted');
      } else {
        body.textContent = body.getAttribute('data-orig-text') || body.textContent;
        body.classList.remove('is-redacted');
      }
    });
  });

  // Copy verification command button
  document.querySelectorAll('[data-copy-cmd]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const text = btn.getAttribute('data-copy-cmd') || '';
      try {
        await navigator.clipboard.writeText(text);
        const orig = btn.textContent;
        btn.textContent = 'Copied';
        window.setTimeout(() => {
          btn.textContent = orig;
        }, 1600);
      } catch {
        // Fallback no-op if clipboard unavailable
      }
    });
  });
})();
