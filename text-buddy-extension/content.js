// ── TextBuddy Content Script ──
// Injects a floating toolbar whenever the user selects text on any webpage.

(function () {
  'use strict';

  // ── State ──
  let toolbar = null;
  let resultPanel = null;
  let currentHighlightedRange = null;
  let selectedText = '';
  let selectedRange = null;
  let hideTimer = null;

  // ── Boot ──
  createToolbar();
  createResultPanel();
  attachListeners();

  // ─────────────────────────────────────────────
  // DOM CREATION
  // ─────────────────────────────────────────────

  function createToolbar() {
    toolbar = document.createElement('div');
    toolbar.id = 'textbuddy-toolbar';
    toolbar.innerHTML = `
      <div class="tb-header">
        <div class="tb-logo">✦</div>
        <span class="tb-title">TextBuddy</span>
        <button class="tb-close" title="Close">✕</button>
      </div>

      <button class="tb-btn" data-action="summarise">
        <span class="tb-btn-icon">📋</span>
        <span class="tb-btn-text">
          <span class="tb-btn-label">Summarise</span>
          <span class="tb-btn-desc">Get the key points fast</span>
        </span>
      </button>

      <button class="tb-btn" data-action="explain">
        <span class="tb-btn-icon">💡</span>
        <span class="tb-btn-text">
          <span class="tb-btn-label">Explain</span>
          <span class="tb-btn-desc">Break it down simply</span>
        </span>
      </button>

      <div class="tb-divider"></div>

      <div class="tb-lang-row">
        <select class="tb-lang-select" id="tb-lang">
          <option value="Hindi">Hindi</option>
          <option value="Spanish">Spanish</option>
          <option value="French">French</option>
          <option value="German">German</option>
          <option value="Japanese">Japanese</option>
          <option value="Chinese">Chinese</option>
          <option value="Arabic">Arabic</option>
          <option value="Portuguese">Portuguese</option>
          <option value="Russian">Russian</option>
          <option value="Korean">Korean</option>
        </select>
      </div>

      <button class="tb-btn" data-action="translate">
        <span class="tb-btn-icon">🌐</span>
        <span class="tb-btn-text">
          <span class="tb-btn-label">Translate</span>
          <span class="tb-btn-desc">Into selected language</span>
        </span>
      </button>

      <div class="tb-divider"></div>

      <button class="tb-btn" data-action="highlight">
        <span class="tb-btn-icon">🖊️</span>
        <span class="tb-btn-text">
          <span class="tb-btn-label">Highlight</span>
          <span class="tb-btn-desc">Mark text on the page</span>
        </span>
      </button>
    `;
    document.body.appendChild(toolbar);

    // Event delegation on the toolbar
    toolbar.addEventListener('mousedown', (e) => e.stopPropagation());
    toolbar.addEventListener('click', handleToolbarClick);
  }

  function createResultPanel() {
    resultPanel = document.createElement('div');
    resultPanel.id = 'textbuddy-result';
    resultPanel.innerHTML = `
      <div class="tb-result-header">
        <span class="tb-result-label" id="tb-result-label">Result</span>
        <button class="tb-result-close">✕</button>
      </div>
      <div class="tb-result-body" id="tb-result-body"></div>
    `;
    document.body.appendChild(resultPanel);

    resultPanel.querySelector('.tb-result-close').addEventListener('click', hideResult);
    resultPanel.addEventListener('mousedown', (e) => e.stopPropagation());
  }

  // ─────────────────────────────────────────────
  // LISTENERS
  // ─────────────────────────────────────────────

  function attachListeners() {
    // Show toolbar after text is selected
    document.addEventListener('mouseup', onMouseUp);

    // Hide on outside click
    document.addEventListener('mousedown', (e) => {
      if (!toolbar.contains(e.target) && !resultPanel.contains(e.target)) {
        hideToolbar();
        // Don't hide result panel on outside click – user may want to keep reading
      }
    });

    // Close button on toolbar
    toolbar.querySelector('.tb-close').addEventListener('click', hideToolbar);

    // Hide if user clicks somewhere and starts a new selection
    document.addEventListener('selectionchange', () => {
      const sel = window.getSelection();
      if (sel && sel.toString().trim().length === 0) {
        clearTimeout(hideTimer);
        hideTimer = setTimeout(hideToolbar, 120);
      }
    });
  }

  function onMouseUp(e) {
    // Small delay so selection is finalised
    setTimeout(() => {
      const sel = window.getSelection();
      const text = sel ? sel.toString().trim() : '';

      if (text.length < 3) {
        hideToolbar();
        return;
      }

      selectedText = text;
      try {
        selectedRange = sel.getRangeAt(0).cloneRange();
      } catch (_) {
        selectedRange = null;
      }

      clearTimeout(hideTimer);
      showToolbar(e.clientX, e.clientY);
    }, 10);
  }

  // ─────────────────────────────────────────────
  // TOOLBAR POSITIONING
  // ─────────────────────────────────────────────

  function showToolbar(x, y) {
    toolbar.style.display = 'flex';

    // Position near cursor – offset so it doesn't overlap
    const OFFSET_X = 12;
    const OFFSET_Y = 14;
    const tw = toolbar.offsetWidth || 220;
    const th = toolbar.offsetHeight || 240;
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    let left = x + OFFSET_X;
    let top  = y + OFFSET_Y;

    // Don't go off right edge
    if (left + tw > vw - 10) left = x - tw - OFFSET_X;
    // Don't go off bottom edge
    if (top + th > vh - 10) {
      top = y - th - OFFSET_Y;
      toolbar.classList.add('tb-flipped');
    } else {
      toolbar.classList.remove('tb-flipped');
    }

    toolbar.style.left = left + 'px';
    toolbar.style.top  = top  + 'px';
  }

  function hideToolbar() {
    if (toolbar) toolbar.style.display = 'none';
  }

  // ─────────────────────────────────────────────
  // BUTTON ACTIONS
  // ─────────────────────────────────────────────

  function handleToolbarClick(e) {
    const btn = e.target.closest('[data-action]');
    if (!btn) return;

    const action = btn.dataset.action;

    if (action === 'highlight') {
      doHighlight();
      hideToolbar();
      return;
    }

    const lang = document.getElementById('tb-lang').value;
    runAIAction(action, selectedText, lang);
    hideToolbar();
  }

  function doHighlight() {
    if (!selectedRange) return;

    // Remove previous highlight
    clearHighlights();

    try {
      const mark = document.createElement('mark');
      mark.className = 'tb-highlight';
      selectedRange.surroundContents(mark);
      currentHighlightedRange = mark;

      // Auto-remove after 8 seconds
      setTimeout(clearHighlights, 8000);
    } catch (err) {
      // surroundContents fails if selection spans multiple elements
      // Fallback: wrap each text node individually
      wrapRangeInHighlight(selectedRange);
    }
  }

  function wrapRangeInHighlight(range) {
    const fragment = range.cloneContents();
    const mark = document.createElement('mark');
    mark.className = 'tb-highlight';
    mark.appendChild(fragment);
    range.deleteContents();
    range.insertNode(mark);
    currentHighlightedRange = mark;
    setTimeout(clearHighlights, 8000);
  }

  function clearHighlights() {
    document.querySelectorAll('.tb-highlight').forEach(el => {
      const parent = el.parentNode;
      if (!parent) return;
      while (el.firstChild) parent.insertBefore(el.firstChild, el);
      parent.removeChild(el);
      parent.normalize();
    });
    currentHighlightedRange = null;
  }

  // ─────────────────────────────────────────────
  // AI REQUEST (via background service worker)
  // ─────────────────────────────────────────────

  async function runAIAction(action, text, lang) {
    // Position result panel near where the toolbar was
    const tbRect = { left: parseFloat(toolbar.style.left), top: parseFloat(toolbar.style.top) };

    showResult(action, null); // show loading
    positionResult(tbRect.left, tbRect.top);

    try {
      const response = await chrome.runtime.sendMessage({
        type: 'AI_REQUEST',
        action,
        text,
        lang
      });

      if (response.error) {
        showResult(action, `⚠️ ${response.error}`);
      } else {
        showResult(action, response.result);
      }
    } catch (err) {
      showResult(action, `⚠️ Error: ${err.message}`);
    }
  }

  // ─────────────────────────────────────────────
  // RESULT PANEL
  // ─────────────────────────────────────────────

  const ACTION_META = {
    summarise: { label: 'Summary',     cls: 'summarise' },
    explain:   { label: 'Explanation', cls: 'explain'   },
    translate: { label: 'Translation', cls: 'translate' },
  };

  function showResult(action, text) {
    const meta = ACTION_META[action] || { label: action, cls: '' };
    const labelEl = document.getElementById('tb-result-label');
    const bodyEl  = document.getElementById('tb-result-body');

    labelEl.textContent = meta.label;
    labelEl.className   = `tb-result-label ${meta.cls}`;

    if (text === null) {
      // Loading state
      bodyEl.innerHTML = `<div class="tb-loading"><span></span><span></span><span></span></div>`;
    } else {
      bodyEl.textContent = text;
    }

    resultPanel.style.display = 'block';
  }

  function hideResult() {
    resultPanel.style.display = 'none';
  }

  function positionResult(nearX, nearY) {
    const rw = 360;
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    let left = nearX;
    let top  = nearY;

    if (left + rw > vw - 10) left = vw - rw - 16;
    if (left < 8) left = 8;
    // Push below toolbar
    top += 20;
    if (top + 200 > vh - 10) top = nearY - 220;

    resultPanel.style.left = left + 'px';
    resultPanel.style.top  = top  + 'px';
  }

})();
