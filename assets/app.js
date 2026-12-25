(function () {
  document.documentElement.classList.add('has-nav-js');

  const copyText = async (text) => {
    if (navigator.clipboard && window.isSecureContext) {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch {
        // Fall through to legacy textarea copy
      }
    }
    try {
      const area = document.createElement('textarea');
      area.value = text;
      area.setAttribute('readonly', '');
      area.style.position = 'fixed';
      area.style.top = '-9999px';
      area.style.left = '-9999px';
      document.body.appendChild(area);
      area.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(area);
      return ok;
    } catch {
      return false;
    }
  };

  // Mobile navigation drawer controller
  const navToggle = document.querySelector('[data-nav-toggle]');
  const primaryNav = document.getElementById('primary-nav');
  const siteHeader = document.querySelector('.site-header');

  if (navToggle && primaryNav) {
    const isNavOpen = () => navToggle.getAttribute('aria-expanded') === 'true';

    const setNavOpen = (open, options) => {
      primaryNav.classList.toggle('is-open', open);
      navToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      if (!open && options && options.returnFocus) {
        navToggle.focus();
      }
    };

    navToggle.addEventListener('click', () => {
      setNavOpen(!isNavOpen());
    });

    primaryNav.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', () => {
        if (isNavOpen()) setNavOpen(false);
      });
    });

    document.addEventListener('click', (event) => {
      if (!isNavOpen()) return;
      const target = event.target;
      if (siteHeader && target instanceof Node && !siteHeader.contains(target)) {
        setNavOpen(false);
      }
    });

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && isNavOpen()) {
        setNavOpen(false, { returnFocus: true });
      }
    });

    if (typeof window.matchMedia === 'function') {
      const desktopQuery = window.matchMedia('(min-width: 761px)');
      const handleViewport = (e) => {
        if (e.matches && isNavOpen()) {
          setNavOpen(false);
        }
      };
      if (typeof desktopQuery.addEventListener === 'function') {
        desktopQuery.addEventListener('change', handleViewport);
      } else if (typeof desktopQuery.addListener === 'function') {
        desktopQuery.addListener(handleViewport);
      }
    } else {
      window.addEventListener('resize', () => {
        if (window.innerWidth > 760 && isNavOpen()) {
          setNavOpen(false);
        }
      });
    }
  }

  // Hero Specimen APG keyboard tabs
  const tabs = Array.from(document.querySelectorAll('[data-specimen-tab]'));
  const panels = Array.from(document.querySelectorAll('[data-specimen-panel]'));
  const stage = document.querySelector('[data-specimen-stage]');

  if (tabs.length && panels.length && stage) {
    let switchTimer = 0;

    const syncTabState = (targetKey) => {
      tabs.forEach((btn) => {
        const isMatch = btn.getAttribute('data-specimen-tab') === targetKey;
        btn.setAttribute('aria-selected', isMatch ? 'true' : 'false');
        btn.setAttribute('tabindex', isMatch ? '0' : '-1');
      });
      panels.forEach((panel) => {
        const isMatch = panel.getAttribute('data-specimen-panel') === targetKey;
        panel.hidden = !isMatch;
      });
    };

    const initialTab = tabs.find((btn) => btn.getAttribute('aria-selected') === 'true') || tabs[0];
    if (initialTab) {
      const initialKey = initialTab.getAttribute('data-specimen-tab');
      if (initialKey) syncTabState(initialKey);
    }

    const activateTab = (targetKey, moveFocus) => {
      if (switchTimer) {
        window.clearTimeout(switchTimer);
        switchTimer = 0;
      }

      const targetBtn = tabs.find((btn) => btn.getAttribute('data-specimen-tab') === targetKey);
      if (moveFocus && targetBtn) {
        tabs.forEach((btn) => {
          btn.setAttribute('tabindex', btn === targetBtn ? '0' : '-1');
        });
        targetBtn.focus();
      }

      stage.classList.add('is-switching');
      switchTimer = window.setTimeout(() => {
        syncTabState(targetKey);
        stage.classList.remove('is-switching');
        switchTimer = 0;
      }, 90);
    };

    tabs.forEach((btn, index) => {
      btn.addEventListener('click', () => {
        const key = btn.getAttribute('data-specimen-tab');
        if (key && btn.getAttribute('aria-selected') !== 'true') {
          activateTab(key, false);
        }
      });

      btn.addEventListener('keydown', (event) => {
        let nextIndex = -1;
        if (event.key === 'ArrowRight') {
          nextIndex = (index + 1) % tabs.length;
        } else if (event.key === 'ArrowLeft') {
          nextIndex = (index - 1 + tabs.length) % tabs.length;
        } else if (event.key === 'Home') {
          nextIndex = 0;
        } else if (event.key === 'End') {
          nextIndex = tabs.length - 1;
        }
        if (nextIndex === -1) return;
        event.preventDefault();
        const nextBtn = tabs[nextIndex];
        const nextKey = nextBtn && nextBtn.getAttribute('data-specimen-tab');
        if (nextKey) {
          activateTab(nextKey, true);
        }
      });
    });
  }

  const getMsgId = (btn, row) => {
    const attrId = btn.getAttribute('data-msg-id');
    if (attrId) return attrId.trim();
    const firstMeta = row.querySelector('.msg-meta span');
    const text = firstMeta && firstMeta.textContent ? firstMeta.textContent.trim() : '';
    return /^MSG-\d+/i.test(text) ? text : '';
  };

  // Interactive Star & Redact toggles inside the Hero Exhibit Specimen
  document.querySelectorAll('[data-demo-star]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const row = btn.closest('.msg-row');
      if (!row) return;
      const pressed = btn.getAttribute('aria-pressed') === 'true';
      const next = !pressed;
      const label = next ? 'Starred' : 'Star';
      const msgId = getMsgId(btn, row);
      btn.setAttribute('aria-pressed', next ? 'true' : 'false');
      btn.textContent = label;
      btn.setAttribute('aria-label', msgId ? `${label} ${msgId}` : `${label} message`);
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
      const label = next ? 'Restore' : 'Redact';
      const msgId = getMsgId(btn, row);
      btn.setAttribute('aria-pressed', next ? 'true' : 'false');
      btn.textContent = label;
      btn.setAttribute('aria-label', msgId ? `${label} ${msgId}` : `${label} message`);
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
    let resetTimer = 0;
    btn.addEventListener('click', async () => {
      const text = btn.getAttribute('data-copy-cmd') || '';
      const orig = btn.getAttribute('data-orig-label') || btn.textContent || 'Copy command';
      if (!btn.hasAttribute('data-orig-label')) {
        btn.setAttribute('data-orig-label', orig);
      }
      const ok = await copyText(text);
      if (!ok) return;
      btn.textContent = 'Copied';
      if (resetTimer) window.clearTimeout(resetTimer);
      resetTimer = window.setTimeout(() => {
        btn.textContent = orig;
        resetTimer = 0;
      }, 1600);
    });
  });

  // Mobile "Copy link for desktop" action
  document.querySelectorAll('[data-copy-page-link]').forEach((btn) => {
    let resetTimer = 0;
    btn.addEventListener('click', async () => {
      const url = btn.getAttribute('data-copy-page-link') || window.location.href;
      const orig = btn.getAttribute('data-orig-label') || btn.textContent || 'Copy link for desktop';
      if (!btn.hasAttribute('data-orig-label')) {
        btn.setAttribute('data-orig-label', orig);
      }
      const statusEl = document.querySelector('[data-copy-page-status]');
      const ok = await copyText(url);
      if (ok) {
        btn.textContent = 'Link copied';
        if (statusEl) {
          statusEl.textContent = '';
          window.setTimeout(() => {
            statusEl.textContent = 'Storefront link copied for desktop';
          }, 10);
        }
        if (resetTimer) window.clearTimeout(resetTimer);
        resetTimer = window.setTimeout(() => {
          btn.textContent = orig;
          resetTimer = 0;
        }, 2000);
      } else if (statusEl) {
        statusEl.textContent = 'Could not copy automatically. Copy the URL from your address bar.';
      }
    });
  });
})();
