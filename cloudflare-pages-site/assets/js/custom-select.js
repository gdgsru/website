/* ==========================================================================
   GDG SRU · Signature Custom Dropdown Enhancer
   Automatically upgrades native <select> elements into elevated registration-
   style popover dropdowns while keeping native <select> synced for FormData,
   validation, and change listeners.
   Opt out on any specific select with data-native-select.
   ========================================================================== */
(() => {
  'use strict';
  if (window.GDGCustomSelect) return;

  const CHEV_SVG = '<svg class="gdg-sel-chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
  const CHECK_SVG = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>';

  const instances = new WeakMap();
  let active = null; // currently open instance
  let uid = 0;

  function shouldSkip(sel) {
    if (!sel || sel.tagName !== 'SELECT') return true;
    if (sel.multiple || sel.size > 1) return true;
    if (sel.hasAttribute('data-native-select')) return true;
    if (sel.classList.contains('gdg-sel-native')) return true;
    if (sel.closest('.reg-picker')) return true;
    return false;
  }

  function getLabelText(sel) {
    const opt = sel.options[sel.selectedIndex] || sel.options[0];
    if (!opt) return { text: 'Select…', placeholder: true };
    const text = (opt.textContent || '').trim() || 'Select…';
    const isPlaceholder = opt.value === '' && (opt.disabled || /choose|select/i.test(text));
    return { text, placeholder: isPlaceholder };
  }

  function closeActive(restoreFocus = false) {
    if (!active) return;
    const inst = active;
    active = null;
    inst.wrap.classList.remove('is-open');
    inst.btn.setAttribute('aria-expanded', 'false');
    if (inst.menu && inst.menu.parentNode) inst.menu.parentNode.removeChild(inst.menu);
    inst.menu = null;
    inst.focusIdx = -1;
    if (restoreFocus && inst.btn.isConnected) inst.btn.focus();
  }

  function positionMenu(inst) {
    if (!inst.menu || !inst.btn.isConnected) return;
    const rect = inst.btn.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const minW = Math.max(rect.width, 200);
    const maxW = Math.min(440, vw - 24);
    const width = Math.min(Math.max(minW, Math.min(inst.menu.scrollWidth + 8, maxW)), maxW);
    inst.menu.style.width = `${Math.round(width)}px`;

    // Horizontal clamp
    let left = rect.left;
    if (left + width > vw - 12) left = Math.max(12, vw - width - 12);
    if (left < 12) left = 12;
    inst.menu.style.left = `${Math.round(left)}px`;

    // Vertical placement (flip upward if space below is tight)
    const spaceBelow = vh - rect.bottom - 12;
    const spaceAbove = rect.top - 12;
    const menuH = Math.min(inst.menu.scrollHeight || 220, 320);
    if (spaceBelow < Math.min(menuH, 180) && spaceAbove > spaceBelow) {
      inst.menu.classList.add('is-above');
      const avail = Math.max(120, Math.min(320, spaceAbove - 6));
      inst.menu.style.maxHeight = `${Math.round(avail)}px`;
      inst.menu.style.top = 'auto';
      inst.menu.style.bottom = `${Math.round(vh - rect.top + 6)}px`;
    } else {
      inst.menu.classList.remove('is-above');
      const avail = Math.max(120, Math.min(320, spaceBelow - 6));
      inst.menu.style.maxHeight = `${Math.round(avail)}px`;
      inst.menu.style.bottom = 'auto';
      inst.menu.style.top = `${Math.round(rect.bottom + 6)}px`;
    }
  }

  function buildMenu(inst) {
    const sel = inst.sel;
    const menu = document.createElement('div');
    menu.className = 'gdg-sel-menu';
    menu.id = inst.menuId;
    menu.setAttribute('role', 'listbox');
    const optButtons = [];
    let groupCount = 0;

    const appendOpt = (opt) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'gdg-sel-opt';
      btn.setAttribute('role', 'option');
      const isSelected = opt.index === sel.selectedIndex;
      btn.setAttribute('aria-selected', String(isSelected));
      if (isSelected) btn.classList.add('is-active');
      if (opt.disabled) btn.disabled = true;
      btn.dataset.optIndex = String(opt.index);

      const labelSpan = document.createElement('span');
      labelSpan.textContent = (opt.textContent || '').trim();
      const checkSpan = document.createElement('span');
      checkSpan.className = 'gdg-sel-check';
      checkSpan.innerHTML = isSelected ? CHECK_SVG : '';
      btn.appendChild(labelSpan);
      btn.appendChild(checkSpan);

      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (opt.disabled) return;
        const changed = sel.selectedIndex !== opt.index;
        sel.selectedIndex = opt.index;
        syncLabel(inst);
        closeActive(true);
        if (changed) {
          sel.dispatchEvent(new Event('input', { bubbles: true }));
          sel.dispatchEvent(new Event('change', { bubbles: true }));
        }
      });

      menu.appendChild(btn);
      optButtons.push(btn);
    };

    const children = Array.from(sel.children);
    if (!children.length) {
      const empty = document.createElement('div');
      empty.className = 'gdg-sel-empty';
      empty.textContent = 'No options available';
      menu.appendChild(empty);
    } else {
      children.forEach((node) => {
        if (node.tagName === 'OPTGROUP') {
          const g = document.createElement('div');
          g.className = 'gdg-sel-group' + (groupCount > 0 ? ' has-sep' : '');
          g.textContent = node.label || '';
          menu.appendChild(g);
          groupCount++;
          Array.from(node.children).forEach((o) => { if (o.tagName === 'OPTION') appendOpt(o); });
        } else if (node.tagName === 'OPTION') {
          appendOpt(node);
        }
      });
    }

    inst.optButtons = optButtons;
    return menu;
  }

  function syncLabel(inst) {
    if (!inst.btn.isConnected) return;
    const { text, placeholder } = getLabelText(inst.sel);
    inst.lbl.textContent = text;
    inst.lbl.classList.toggle('is-placeholder', placeholder);
    inst.btn.disabled = !!inst.sel.disabled;
    inst.btn.title = text;
  }

  function openMenu(inst) {
    if (inst.sel.disabled) return;
    if (active === inst) { closeActive(true); return; }
    closeActive(false);

    const menu = buildMenu(inst);
    inst.menu = menu;
    document.body.appendChild(menu);
    inst.wrap.classList.add('is-open');
    inst.btn.setAttribute('aria-expanded', 'true');
    active = inst;
    positionMenu(inst);

    const activeBtn = menu.querySelector('.gdg-sel-opt.is-active') || menu.querySelector('.gdg-sel-opt:not(:disabled)');
    if (activeBtn) {
      inst.focusIdx = inst.optButtons.indexOf(activeBtn);
      activeBtn.classList.add('is-focused');
      activeBtn.scrollIntoView({ block: 'nearest' });
    }
  }

  function moveFocus(inst, delta) {
    const btns = inst.optButtons.filter((b) => !b.disabled);
    if (!btns.length) return;
    inst.optButtons.forEach((b) => b.classList.remove('is-focused'));
    const curBtn = inst.focusIdx >= 0 ? inst.optButtons[inst.focusIdx] : null;
    let pos = curBtn ? btns.indexOf(curBtn) : -1;
    pos = (pos + delta + btns.length) % btns.length;
    const target = btns[pos];
    inst.focusIdx = inst.optButtons.indexOf(target);
    target.classList.add('is-focused');
    target.scrollIntoView({ block: 'nearest' });
  }

  function enhanceSelect(sel) {
    if (shouldSkip(sel) || instances.has(sel)) return;
    if (!sel.parentNode) return;

    const id = ++uid;
    const menuId = `gdg-sel-menu-${id}`;
    const wrap = document.createElement('div');
    wrap.className = 'gdg-sel';

    // Match inline / compact sizing hints from original select
    const inlineStyle = sel.getAttribute('style') || '';
    if (/width\s*:\s*auto/i.test(inlineStyle) || sel.closest('.mc-toolbar, .reg-toolbar, .ev-toolbar')) {
      wrap.classList.add('is-inline', 'is-compact');
    } else if (sel.closest('.mc-studio-pill, .mc-pill-field, .mc-filters')) {
      wrap.classList.add('is-compact');
    }
    if (inlineStyle.includes('min-width')) {
      const m = inlineStyle.match(/min-width\s*:\s*([^;]+)/i);
      if (m) wrap.style.minWidth = m[1].trim();
    }

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'gdg-sel-btn';
    btn.setAttribute('role', 'combobox');
    btn.setAttribute('aria-haspopup', 'listbox');
    btn.setAttribute('aria-expanded', 'false');
    btn.setAttribute('aria-controls', menuId);
    const ariaLbl = sel.getAttribute('aria-label');
    if (ariaLbl) btn.setAttribute('aria-label', ariaLbl);

    const lbl = document.createElement('span');
    lbl.className = 'gdg-sel-lbl';
    btn.appendChild(lbl);
    btn.insertAdjacentHTML('beforeend', CHEV_SVG);

    sel.parentNode.insertBefore(wrap, sel);
    wrap.appendChild(btn);
    wrap.appendChild(sel);
    sel.classList.add('gdg-sel-native');
    sel.setAttribute('tabindex', '-1');

    const inst = { sel, wrap, btn, lbl, menu: null, menuId, optButtons: [], focusIdx: -1 };
    instances.set(sel, inst);
    syncLabel(inst);

    btn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      openMenu(inst);
    });

    btn.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (active !== inst) openMenu(inst);
        else moveFocus(inst, 1);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (active !== inst) openMenu(inst);
        else moveFocus(inst, -1);
      } else if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        if (active === inst && inst.focusIdx >= 0 && inst.optButtons[inst.focusIdx]) {
          inst.optButtons[inst.focusIdx].click();
        } else {
          openMenu(inst);
        }
      } else if (e.key === 'Escape' && active === inst) {
        e.preventDefault();
        e.stopPropagation();
        closeActive(true);
      } else if (e.key === 'Home' && active === inst) {
        e.preventDefault();
        inst.focusIdx = -1;
        moveFocus(inst, 1);
      } else if (e.key === 'End' && active === inst) {
        e.preventDefault();
        inst.focusIdx = 0;
        moveFocus(inst, -1);
      }
    });

    sel.addEventListener('change', () => syncLabel(inst));
    sel.addEventListener('input', () => syncLabel(inst));
    sel.addEventListener('focus', () => { if (btn.isConnected) btn.focus(); });

    // Intercept programmatic value updates (e.g. select.value = 'foo')
    const valDesc = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value');
    if (valDesc && valDesc.set && valDesc.get) {
      try {
        Object.defineProperty(sel, 'value', {
          configurable: true,
          get() { return valDesc.get.call(this); },
          set(v) { valDesc.set.call(this, v); syncLabel(inst); }
        });
      } catch {}
    }

    // Watch dynamic <option> or disabled attribute changes inside this select
    const mo = new MutationObserver(() => {
      syncLabel(inst);
      if (active === inst) {
        closeActive(false);
      }
    });
    mo.observe(sel, { childList: true, subtree: true, attributes: true, attributeFilter: ['disabled', 'selected'] });
    inst.observer = mo;
  }

  function scan(root = document) {
    if (!root || !root.querySelectorAll) return;
    if (root.tagName === 'SELECT') { enhanceSelect(root); return; }
    root.querySelectorAll('select').forEach(enhanceSelect);
  }

  // Global close handlers
  document.addEventListener('click', (e) => {
    if (!active) return;
    if (active.wrap.contains(e.target) || (active.menu && active.menu.contains(e.target))) return;
    closeActive(false);
  }, true);

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && active) closeActive(true);
  }, true);

  window.addEventListener('resize', () => { if (active) positionMenu(active); }, { passive: true });
  window.addEventListener('scroll', (e) => {
    if (!active) return;
    if (active.menu && active.menu.contains(e.target)) return;
    if (!active.btn.isConnected) { closeActive(false); return; }
    positionMenu(active);
  }, true);

  // Watch DOM for dynamically injected selects (admin screens, modals, drawers, public pages)
  const docObserver = new MutationObserver((mutations) => {
    if (active && !active.btn.isConnected) closeActive(false);
    for (const m of mutations) {
      for (const node of m.addedNodes) {
        if (node.nodeType !== 1) continue;
        if (node.tagName === 'SELECT') enhanceSelect(node);
        else if (node.querySelectorAll) scan(node);
      }
    }
  });

  function init() {
    scan(document);
    if (document.body) docObserver.observe(document.body, { childList: true, subtree: true });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
  else init();

  window.GDGCustomSelect = { scan, enhance: enhanceSelect, close: closeActive };
})();
