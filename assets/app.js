(function () {
  'use strict';

  const studio = document.querySelector('[data-studio-sample]');
  if (studio) {
    const defaultMessages = [
      {
        id: '1',
        time: 'Oct 12, 2026, 9:15 AM',
        role: 'other',
        rawSender: 'Hannah Brooks',
        legalSender: 'Landlord A',
        text: 'Confirming you received the signed move-out walkthrough checklist for Apt 4B?',
        starred: false,
        redacted: false
      },
      {
        id: '2',
        time: 'Oct 12, 2026, 9:24 AM',
        role: 'self',
        rawSender: 'You',
        legalSender: 'Jordan Miller',
        text: 'Finished cleaning the living room and took this final walkthrough photo before locking up.',
        starred: true,
        redacted: false
      },
      {
        id: '3',
        time: 'Oct 12, 2026, 9:33 AM',
        role: 'other',
        rawSender: 'Hannah Brooks',
        legalSender: 'Landlord A',
        text: 'Looks spotless. Full $2,400 security deposit refund will go out Friday.',
        starred: false,
        redacted: false
      }
    ];

    const state = {
      filter: 'all',
      useLegalNames: true,
      selfAlias: 'Jordan Miller',
      messages: defaultMessages.map((m) => ({ ...m }))
    };

    const filterBtns = Array.from(studio.querySelectorAll('[data-filter]'));
    const aliasToggle = studio.querySelector('[data-alias-toggle]');
    const aliasInput = studio.querySelector('[data-alias-input]');
    const resetBtn = studio.querySelector('[data-studio-reset]');
    const rowEls = Array.from(studio.querySelectorAll('[data-sample-row]'));
    const emptyEl = studio.querySelector('[data-studio-empty]');
    const statusEl = studio.querySelector('[data-studio-status]');
    const hashEl = studio.querySelector('[data-studio-hash]');

    // Carried receipt elements in piece-8
    const receiptScope = document.querySelector('[data-receipt-scope]');
    const receiptSender = document.querySelector('[data-receipt-sender]');
    const receiptEdits = document.querySelector('[data-receipt-edits]');
    const receiptDigest = document.querySelector('[data-receipt-digest]');

    function fallbackHash(str) {
      let h1 = 0xdeadbeef ^ str.length;
      let h2 = 0x41c6ce57 ^ str.length;
      for (let i = 0; i < str.length; i++) {
        const ch = str.charCodeAt(i);
        h1 = Math.imul(h1 ^ ch, 2654435761);
        h2 = Math.imul(h2 ^ ch, 1597334677);
      }
      h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
      h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
      return (h2 >>> 0).toString(16).padStart(8, '0') + (h1 >>> 0).toString(16).padStart(8, '0');
    }

    async function computeDigest(payload) {
      if (window.crypto && window.crypto.subtle && window.TextEncoder) {
        try {
          const bytes = new TextEncoder().encode(payload);
          const buf = await window.crypto.subtle.digest('SHA-256', bytes);
          const hex = Array.from(new Uint8Array(buf))
            .map((b) => b.toString(16).padStart(2, '0'))
            .join('');
          return hex.slice(0, 12) + '...' + hex.slice(-8);
        } catch {
          // Fall through when crypto.subtle is unavailable in non-secure context
        }
      }
      const hex = fallbackHash(payload);
      return hex.slice(0, 8) + '...' + hex.slice(-6);
    }

    function senderNameFor(msg) {
      if (msg.role === 'self') {
        const custom = (state.selfAlias || '').trim();
        return state.useLegalNames ? (custom || 'Jordan Miller') : msg.rawSender;
      }
      return state.useLegalNames ? msg.legalSender : msg.rawSender;
    }

    let digestRun = 0;

    function render() {
      const visible = state.messages.filter((m) => state.filter === 'all' || m.starred);
      const starredCount = state.messages.filter((m) => m.starred).length;
      const redactedCount = state.messages.filter((m) => m.redacted).length;

      filterBtns.forEach((btn) => {
        const active = btn.getAttribute('data-filter') === state.filter;
        btn.setAttribute('aria-pressed', active ? 'true' : 'false');
        if (btn.getAttribute('data-filter') === 'starred') {
          btn.textContent = 'Starred only (' + starredCount + ')';
        }
      });

      if (aliasToggle) {
        aliasToggle.setAttribute('aria-pressed', state.useLegalNames ? 'true' : 'false');
        aliasToggle.textContent = state.useLegalNames ? 'Using legal names' : 'Use legal names';
      }
      if (aliasInput) {
        aliasInput.disabled = !state.useLegalNames;
      }

      let batesIndex = 0;
      const canonicalLines = [];

      rowEls.forEach((row) => {
        const id = row.getAttribute('data-sample-row');
        const msg = state.messages.find((m) => m.id === id);
        if (!msg) return;

        const isShown = state.filter === 'all' || msg.starred;
        row.hidden = !isShown;
        row.classList.toggle('is-starred', msg.starred);

        const sender = senderNameFor(msg);
        const bodyText = msg.redacted ? '[REDACTED]' : msg.text;

        const batesEl = row.querySelector('[data-bates]');
        if (isShown) {
          batesIndex += 1;
          const bates = 'MSG-' + String(batesIndex).padStart(4, '0');
          if (batesEl) batesEl.textContent = bates;
          canonicalLines.push(bates + '|' + msg.time + '|' + sender + '|' + bodyText);
        }

        const senderEl = row.querySelector('[data-sender]');
        if (senderEl) senderEl.textContent = sender;

        const bodyEl = row.querySelector('[data-body]');
        if (bodyEl) {
          bodyEl.textContent = bodyText;
          bodyEl.classList.toggle('is-redacted', msg.redacted);
        }

        const starBtn = row.querySelector('[data-row-star]');
        if (starBtn) {
          starBtn.setAttribute('aria-pressed', msg.starred ? 'true' : 'false');
          starBtn.textContent = msg.starred ? 'Starred' : 'Star';
        }

        const redactBtn = row.querySelector('[data-row-redact]');
        if (redactBtn) {
          redactBtn.setAttribute('aria-pressed', msg.redacted ? 'true' : 'false');
          redactBtn.textContent = msg.redacted ? 'Restore' : 'Redact';
        }
      });

      if (emptyEl) {
        emptyEl.hidden = visible.length > 0;
      }

      const scopeLabel = visible.length === 1 ? '1 message in export' : visible.length + ' messages in export';
      if (statusEl) {
        statusEl.textContent = scopeLabel + ' · ' + starredCount + ' starred · ' + redactedCount + ' redacted';
      }

      if (receiptScope) {
        receiptScope.textContent = state.filter === 'starred' ? 'Starred only (' + visible.length + ')' : 'All sample messages (' + visible.length + ')';
      }
      if (receiptSender) {
        receiptSender.textContent = state.useLegalNames ? ((state.selfAlias || '').trim() || 'Jordan Miller') : 'You (raw label)';
      }
      if (receiptEdits) {
        receiptEdits.textContent = starredCount + ' starred, ' + redactedCount + ' redacted';
      }

      const runId = ++digestRun;
      const payload = canonicalLines.join('\n') || 'EMPTY_SELECTION';
      computeDigest(payload).then((digest) => {
        if (runId !== digestRun) return;
        if (hashEl) hashEl.textContent = digest;
        if (receiptDigest) receiptDigest.textContent = digest;
      });
    }

    filterBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const next = btn.getAttribute('data-filter');
        if (next && next !== state.filter) {
          state.filter = next;
          render();
        }
      });
    });

    if (aliasToggle) {
      aliasToggle.addEventListener('click', () => {
        state.useLegalNames = !state.useLegalNames;
        render();
      });
    }

    if (aliasInput) {
      aliasInput.addEventListener('input', () => {
        state.selfAlias = aliasInput.value;
        render();
      });
    }

    studio.addEventListener('click', (event) => {
      const starBtn = event.target.closest('[data-row-star]');
      if (starBtn) {
        const row = starBtn.closest('[data-sample-row]');
        const msg = row && state.messages.find((m) => m.id === row.getAttribute('data-sample-row'));
        if (msg) {
          msg.starred = !msg.starred;
          render();
        }
        return;
      }

      const redactBtn = event.target.closest('[data-row-redact]');
      if (redactBtn) {
        const row = redactBtn.closest('[data-sample-row]');
        const msg = row && state.messages.find((m) => m.id === row.getAttribute('data-sample-row'));
        if (msg) {
          msg.redacted = !msg.redacted;
          render();
        }
      }
    });

    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        state.filter = 'all';
        state.useLegalNames = true;
        state.selfAlias = 'Jordan Miller';
        state.messages = defaultMessages.map((m) => ({ ...m }));
        if (aliasInput) aliasInput.value = state.selfAlias;
        render();
      });
    }

    render();
  }

  // Copy SHA-256 verification command with honest feedback
  document.querySelectorAll('[data-copy-cmd]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const text = btn.getAttribute('data-copy-cmd') || '';
      const feedback = document.querySelector('[data-copy-feedback]');
      try {
        if (!navigator.clipboard || !navigator.clipboard.writeText) {
          throw new Error('Clipboard unavailable');
        }
        await navigator.clipboard.writeText(text);
        btn.textContent = 'Copied';
        if (feedback) feedback.textContent = 'Command copied.';
        window.setTimeout(() => {
          btn.textContent = 'Copy command';
          if (feedback) feedback.textContent = '';
        }, 1800);
      } catch {
        if (feedback) feedback.textContent = 'Select and copy the command manually.';
      }
    });
  });
})();
