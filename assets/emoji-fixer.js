(function () {
  'use strict';

  // Exact browser port of src/lib/mojibake.ts
  const utf8Decoder = new TextDecoder('utf-8', { fatal: true });

  function fixFacebookMojibake(input) {
    if (!input) return input;

    let hasHighLatin1 = false;
    for (let i = 0; i < input.length; i++) {
      const code = input.charCodeAt(i);
      // Any code point above 0xFF means the string is already true Unicode.
      if (code > 0xff) {
        return input;
      }
      if (code >= 0x80) {
        hasHighLatin1 = true;
      }
    }

    // Pure ASCII needs no decoding.
    if (!hasHighLatin1) {
      return input;
    }

    const bytes = new Uint8Array(input.length);
    for (let i = 0; i < input.length; i++) {
      bytes[i] = input.charCodeAt(i);
    }

    try {
      const decoded = utf8Decoder.decode(bytes);
      if (decoded.length < input.length) {
        return decoded;
      }
      return input;
    } catch {
      // Not a valid UTF-8 byte sequence (for example legitimate Latin-1 "Café").
      return input;
    }
  }

  function deepFixMojibake(value) {
    if (typeof value === 'string') {
      return fixFacebookMojibake(value);
    }
    if (Array.isArray(value)) {
      return value.map(function (item) {
        return deepFixMojibake(item);
      });
    }
    if (value && typeof value === 'object') {
      const out = {};
      Object.entries(value).forEach(function (entry) {
        out[entry[0]] = deepFixMojibake(entry[1]);
      });
      return out;
    }
    return value;
  }

  window.ThreadVaultEmojiFixer = Object.freeze({
    fixFacebookMojibake: fixFacebookMojibake,
    deepFixMojibake: deepFixMojibake,
  });

  const root = document.querySelector('[data-fixer]');
  if (!root) return;

  const textarea = root.querySelector('[data-fixer-input]');
  const fileInput = root.querySelector('[data-fixer-file]');
  const fileNameEl = root.querySelector('[data-fixer-file-name]');
  const sampleBtn = root.querySelector('[data-fixer-sample]');
  const clearBtn = root.querySelector('[data-fixer-clear]');
  const copyBtn = root.querySelector('[data-fixer-copy]');
  const downloadBtn = root.querySelector('[data-fixer-download]');
  const statusEl = root.querySelector('[data-fixer-status]');
  const emptyEl = root.querySelector('[data-fixer-empty]');
  const previewHost = root.querySelector('[data-fixer-preview]');
  const inputPane = root.querySelector('[data-fixer-input-pane]');

  if (!textarea || !fileInput || !statusEl || !previewHost || !emptyEl || !copyBtn || !downloadBtn) {
    return;
  }

  const INITIAL_STATUS = statusEl.textContent;
  let copyResetTimer = 0;

  function pluralize(count, word) {
    return count === 1 ? word : word + 's';
  }

  function toMetaMojibake(text) {
    const bytes = new TextEncoder().encode(text);
    return Array.from(bytes, function (byte) {
      return String.fromCharCode(byte);
    }).join('');
  }

  function buildSampleText() {
    const sample = {
      participants: [
        { name: toMetaMojibake('Renée') },
        { name: toMetaMojibake('José Rivera') },
        { name: 'Sam Lee' },
      ],
      messages: [
        {
          sender_name: 'Sam Lee',
          timestamp_ms: Date.UTC(2026, 9, 12, 9, 24, 0),
          content: 'Thanks, see you then.',
          type: 'Generic',
        },
        {
          sender_name: toMetaMojibake('Renée'),
          timestamp_ms: Date.UTC(2026, 9, 12, 9, 21, 0),
          content: toMetaMojibake('Perfect, thank you ✔'),
          type: 'Generic',
        },
        {
          sender_name: toMetaMojibake('José Rivera'),
          timestamp_ms: Date.UTC(2026, 9, 12, 9, 18, 0),
          content: toMetaMojibake('Café is open. Receipt attached 😂'),
          type: 'Generic',
          photos: [
            { uri: 'your_facebook_activity/messages/inbox/thread/photos/photo1.jpg' },
          ],
        },
        {
          sender_name: toMetaMojibake('Renée'),
          timestamp_ms: Date.UTC(2026, 9, 12, 9, 15, 0),
          content: toMetaMojibake('See you at 5 👍'),
          type: 'Generic',
        },
      ],
      title: toMetaMojibake('Renée & José'),
      thread_type: 'Regular',
    };
    return JSON.stringify(sample, null, 2);
  }

  const SAMPLE_TEXT = buildSampleText();

  function deepRepairWithCount(value) {
    let repairedStrings = 0;

    function walk(item) {
      if (typeof item === 'string') {
        const next = fixFacebookMojibake(item);
        if (next !== item) repairedStrings += 1;
        return next;
      }
      if (Array.isArray(item)) {
        return item.map(walk);
      }
      if (item && typeof item === 'object') {
        const out = {};
        Object.entries(item).forEach(function (entry) {
          out[entry[0]] = walk(entry[1]);
        });
        return out;
      }
      return item;
    }

    return { value: walk(value), repairedStrings: repairedStrings };
  }

  function countChangedStrings(original, repaired) {
    let count = 0;

    function walk(before, after) {
      if (typeof before === 'string') {
        if (typeof after === 'string' && before !== after) count += 1;
        return;
      }
      if (Array.isArray(before) && Array.isArray(after)) {
        const length = Math.min(before.length, after.length);
        for (let i = 0; i < length; i++) {
          walk(before[i], after[i]);
        }
        return;
      }
      if (before && after && typeof before === 'object' && typeof after === 'object') {
        Object.keys(before).forEach(function (key) {
          walk(before[key], after[key]);
        });
      }
    }

    walk(original, repaired);
    return count;
  }

  function formatTimestamp(value) {
    const ms = typeof value === 'number' ? value : Number(value);
    if (!Number.isFinite(ms) || ms <= 0) return 'Time unavailable';
    const date = new Date(ms);
    if (Number.isNaN(date.getTime())) return 'Time unavailable';
    const formatted = new Intl.DateTimeFormat('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      second: '2-digit',
      hour12: true,
      timeZone: 'UTC',
    }).format(date);
    return formatted + ' UTC';
  }

  function countLabel(count, label) {
    return count + ' ' + label + (count === 1 ? '' : 's');
  }

  function attachmentParts(message) {
    const parts = [];
    if (Array.isArray(message.photos) && message.photos.length) {
      parts.push(countLabel(message.photos.length, 'photo'));
    }
    if (Array.isArray(message.videos) && message.videos.length) {
      parts.push(countLabel(message.videos.length, 'video'));
    }
    if (Array.isArray(message.audio_files) && message.audio_files.length) {
      parts.push(countLabel(message.audio_files.length, 'audio file'));
    }
    if (Array.isArray(message.files) && message.files.length) {
      parts.push(countLabel(message.files.length, 'file attachment'));
    }
    if (message.sticker && typeof message.sticker === 'object') {
      parts.push('sticker');
    }
    return parts;
  }

  function fallbackText(message) {
    if (Array.isArray(message.photos) && message.photos.length) return 'Photo attachment';
    if (Array.isArray(message.videos) && message.videos.length) return 'Video attachment';
    if (Array.isArray(message.audio_files) && message.audio_files.length) return 'Audio attachment';
    if (Array.isArray(message.files) && message.files.length) return 'File attachment';
    if (message.sticker && typeof message.sticker === 'object') return 'Sticker';
    return 'Message has no text.';
  }

  function buildMessagesPreview(messages) {
    const ordered = messages
      .map(function (message, index) {
        return { message: message, index: index };
      })
      .sort(function (a, b) {
        const aMsg = a.message && typeof a.message === 'object' ? a.message : {};
        const bMsg = b.message && typeof b.message === 'object' ? b.message : {};
        const aTime = Number(aMsg.timestamp_ms);
        const bTime = Number(bMsg.timestamp_ms);
        const aValid = Number.isFinite(aTime) ? aTime : 0;
        const bValid = Number.isFinite(bTime) ? bTime : 0;
        if (aValid !== bValid) return aValid - bValid;
        return a.index - b.index;
      })
      .map(function (entry) {
        return entry.message;
      });

    const shown = ordered.slice(-12);
    const fragment = document.createDocumentFragment();

    const meta = document.createElement('p');
    meta.className = 'fixer-preview-meta';
    if (ordered.length > shown.length) {
      meta.textContent = 'Showing the latest ' + shown.length + ' of ' + ordered.length + ' messages in chronological order.';
    } else {
      meta.textContent = 'Showing ' + ordered.length + ' ' + pluralize(ordered.length, 'message') + ' in chronological order.';
    }
    fragment.appendChild(meta);

    const preview = document.createElement('div');
    preview.className = 'fixer-preview';

    shown.forEach(function (rawMessage) {
      const message = rawMessage && typeof rawMessage === 'object' ? rawMessage : {};
      const row = document.createElement('div');
      row.className = 'fixer-msg';

      const head = document.createElement('div');
      head.className = 'fixer-msg-head';

      const sender = document.createElement('span');
      sender.className = 'fixer-msg-sender';
      const senderName = typeof message.sender_name === 'string' ? message.sender_name.trim() : '';
      sender.textContent = senderName || 'Unknown sender';

      const time = document.createElement('span');
      time.className = 'fixer-msg-time';
      time.textContent = formatTimestamp(message.timestamp_ms);

      head.appendChild(sender);
      head.appendChild(time);
      row.appendChild(head);

      const body = document.createElement('p');
      body.className = 'fixer-msg-text';
      const content = typeof message.content === 'string' ? message.content.trim() : '';
      body.textContent = content || fallbackText(message);
      row.appendChild(body);

      const attachments = attachmentParts(message);
      if (attachments.length) {
        const attachmentLine = document.createElement('p');
        attachmentLine.className = 'fixer-msg-attachments';
        attachmentLine.textContent = attachments.join(', ') + ' attached';
        row.appendChild(attachmentLine);
      }

      preview.appendChild(row);
    });

    fragment.appendChild(preview);
    return fragment;
  }

  function buildPrePreview(text) {
    const pre = document.createElement('pre');
    pre.className = 'fixer-pre';
    pre.textContent = text;
    return pre;
  }

  function resetCopyFeedback() {
    window.clearTimeout(copyResetTimer);
    copyBtn.textContent = 'Copy repaired text';
  }

  function resetOutput() {
    resetCopyFeedback();
    previewHost.replaceChildren();
    previewHost.hidden = true;
    emptyEl.hidden = false;
    copyBtn.disabled = true;
    downloadBtn.disabled = true;
    downloadBtn.textContent = 'Download repaired .json';
    statusEl.classList.remove('is-success', 'is-error');
    statusEl.textContent = INITIAL_STATUS;
    state.outputText = '';
    state.downloadName = '';
    state.downloadExt = 'json';
  }

  const state = {
    outputText: '',
    downloadName: '',
    downloadExt: 'json',
  };

  function setStatus(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.toggle('is-success', kind === 'success');
    statusEl.classList.toggle('is-error', kind === 'error');
  }

  function setResult(options) {
    resetCopyFeedback();
    state.outputText = options.outputText || '';
    state.downloadName = options.downloadName || '';
    state.downloadExt = options.downloadExt || 'json';

    previewHost.replaceChildren();
    if (options.previewNode) {
      previewHost.appendChild(options.previewNode);
      previewHost.hidden = false;
      emptyEl.hidden = true;
    } else {
      previewHost.hidden = true;
      emptyEl.hidden = false;
    }

    setStatus(options.status, options.kind);
    copyBtn.disabled = !state.outputText;
    downloadBtn.disabled = !state.outputText;
    downloadBtn.textContent = 'Download repaired .' + state.downloadExt;
  }

  function processText(rawText, options) {
    const source = options || {};
    const fileName = source.fileName || '';

    if (typeof rawText !== 'string' || rawText.trim() === '') {
      resetOutput();
      return;
    }

    let parsedJson;
    let isJson = false;
    try {
      parsedJson = JSON.parse(rawText);
      isJson = true;
    } catch (error) {
      isJson = false;
    }

    if (isJson) {
      const result = deepRepairWithCount(parsedJson);
      const repaired = result.value;
      const repairedStrings = result.repairedStrings;
      const repairedText = JSON.stringify(repaired, null, 2);
      const outputText = repairedText + '\n';
      const baseName = fileName ? fileName.replace(/\.json$/i, '') : 'repaired-facebook-messages';
      const safeBaseName = baseName || 'repaired-facebook-messages';
      const downloadName = safeBaseName + '-repaired.json';
      const hasMessages = repaired && typeof repaired === 'object' && Array.isArray(repaired.messages);

      if (hasMessages) {
        const scanned = repaired.messages.length;
        const repairedMessages = parsedJson.messages.reduce(function (total, originalMessage, index) {
          return total + (countChangedStrings(originalMessage, repaired.messages[index]) > 0 ? 1 : 0);
        }, 0);

        let status;
        if (repairedStrings === 0) {
          status = 'No garbled text found. ' + scanned + ' ' + pluralize(scanned, 'message') + ' scanned.';
        } else if (repairedMessages === scanned) {
          status =
            'Fixed ' + repairedStrings + ' ' + pluralize(repairedStrings, 'string') +
            ' across ' + repairedMessages + ' ' + pluralize(repairedMessages, 'message') + '.';
        } else {
          status =
            'Fixed ' + repairedStrings + ' ' + pluralize(repairedStrings, 'string') +
            ' across ' + repairedMessages + ' of ' + scanned + ' messages.';
        }

        setResult({
          status: status,
          kind: repairedStrings > 0 ? 'success' : null,
          previewNode: buildMessagesPreview(repaired.messages),
          outputText: outputText,
          downloadName: downloadName,
          downloadExt: 'json',
        });
      } else {
        const status =
          repairedStrings === 0
            ? 'No garbled text found.'
            : 'Fixed ' + repairedStrings + ' ' + pluralize(repairedStrings, 'string') + '.';
        setResult({
          status: status,
          kind: repairedStrings > 0 ? 'success' : null,
          previewNode: buildPrePreview(repairedText),
          outputText: outputText,
          downloadName: downloadName,
          downloadExt: 'json',
        });
      }
      return;
    }

    const repairedPlain = fixFacebookMojibake(rawText);
    const changed = repairedPlain !== rawText;
    const trimmed = rawText.trim();
    const looksLikeJson = trimmed.charAt(0) === '{' || trimmed.charAt(0) === '[';
    const baseName = fileName ? fileName.replace(/\.json$/i, '') : 'repaired-facebook-text';
    const safeBaseName = baseName || 'repaired-facebook-text';
    const downloadName = safeBaseName + '-repaired.txt';

    let status;
    let kind = changed ? 'success' : null;
    if (looksLikeJson) {
      status = changed
        ? 'This is not valid JSON as a whole. Repaired 1 string in the text preview; check for a cut-off file.'
        : 'This is not valid JSON as a whole, and no garbled text was found. Check for a cut-off file.';
      kind = 'error';
    } else {
      status = changed ? 'Fixed 1 string.' : 'No garbled text found.';
    }

    setResult({
      status: status,
      kind: kind,
      previewNode: buildPrePreview(repairedPlain),
      outputText: repairedPlain,
      downloadName: downloadName,
      downloadExt: 'txt',
    });
  }

  function handleFile(file) {
    if (!file) return;
    resetCopyFeedback();
    fileNameEl.textContent = 'Reading ' + file.name + '...';

    const reader = new FileReader();
    reader.onload = function () {
      const text = typeof reader.result === 'string' ? reader.result : '';
      fileNameEl.textContent = 'Loaded ' + file.name;
      textarea.value = '';
      processText(text, { fileName: file.name });
    };
    reader.onerror = function () {
      fileNameEl.textContent = '';
      fileInput.value = '';
      resetOutput();
      setStatus('Could not read that file. Choose it again or paste the text instead.', 'error');
    };
    reader.readAsText(file, 'utf-8');
  }

  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch (error) {
      try {
        const helper = document.createElement('textarea');
        helper.value = text;
        helper.setAttribute('readonly', '');
        helper.style.position = 'fixed';
        helper.style.top = '-1000px';
        helper.style.opacity = '0';
        document.body.appendChild(helper);
        helper.select();
        const copied = document.execCommand('copy');
        helper.remove();
        return copied;
      } catch (fallbackError) {
        return false;
      }
    }
  }

  textarea.addEventListener('input', function () {
    if (fileInput.value || fileNameEl.textContent) {
      fileInput.value = '';
      fileNameEl.textContent = '';
    }
    processText(textarea.value, { fileName: '' });
  });

  fileInput.addEventListener('change', function () {
    const file = fileInput.files && fileInput.files[0];
    if (file) handleFile(file);
  });

  if (sampleBtn) {
    sampleBtn.addEventListener('click', function () {
      fileInput.value = '';
      fileNameEl.textContent = '';
      textarea.value = SAMPLE_TEXT;
      processText(SAMPLE_TEXT, { fileName: '' });
    });
  }

  if (clearBtn) {
    clearBtn.addEventListener('click', function () {
      textarea.value = '';
      fileInput.value = '';
      fileNameEl.textContent = '';
      resetOutput();
    });
  }

  copyBtn.addEventListener('click', async function () {
    if (!state.outputText) return;
    const copied = await copyText(state.outputText);
    if (copied) {
      resetCopyFeedback();
      copyBtn.textContent = 'Copied';
      copyResetTimer = window.setTimeout(function () {
        copyBtn.textContent = 'Copy repaired text';
      }, 1600);
    } else {
      setStatus('Copy did not work in this browser. Select the preview text and copy it instead.', 'error');
    }
  });

  downloadBtn.addEventListener('click', function () {
    if (!state.outputText || !state.downloadName) return;
    const mime = state.downloadExt === 'json' ? 'application/json' : 'text/plain';
    const blob = new Blob([state.outputText], { type: mime + ';charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = state.downloadName;
    link.rel = 'noopener';
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(function () {
      URL.revokeObjectURL(url);
    }, 1000);
  });

  ['dragenter', 'dragover'].forEach(function (eventName) {
    root.addEventListener(eventName, function (event) {
      if (!event.dataTransfer || !Array.from(event.dataTransfer.types || []).includes('Files')) return;
      event.preventDefault();
      if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy';
      if (inputPane) inputPane.classList.add('is-dragover');
    });
  });

  root.addEventListener('dragleave', function (event) {
    if (!event.relatedTarget || !root.contains(event.relatedTarget)) {
      if (inputPane) inputPane.classList.remove('is-dragover');
    }
  });

  root.addEventListener('drop', function (event) {
    event.preventDefault();
    if (inputPane) inputPane.classList.remove('is-dragover');
    const file = event.dataTransfer && event.dataTransfer.files && event.dataTransfer.files[0];
    if (file) handleFile(file);
  });

  resetOutput();
})();
