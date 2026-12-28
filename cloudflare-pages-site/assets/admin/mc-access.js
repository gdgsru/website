/* Mission Control → Access & Permissions (Custom Per-User Checkboxes)
 * Backed by Supabase RLS (public.has_perm) + Owner-only RPCs:
 *   admin_list_access(), admin_save_access(...), admin_delete_access(...)
 */
(() => {
  'use strict';
  const MC = window.MC;
  const sb = () => MC.sb;
  const { $, $$, esc, icon, setWorkspace, toast, confirmDialog, drawer, authErrorText, audit } = MC;

  const PERM_GROUPS = [
    ['Events & Check-in', [
      ['events', 'Events', 'Create, edit & publish events and outcome recaps'],
      ['registrations', 'Registrations', 'View registrants, door check-in & CSV export'],
      ['attendance', 'Attendance', 'Import rosters & live QR scanner'],
      ['certificates', 'Certificates', 'Certificate Studio, logos & claim toggles']
    ]],
    ['Website Content', [
      ['announcement', 'Announcement bar', 'Global banner above site header'],
      ['blog', 'Blog Series & Posts', 'Manage series, articles & auto-fetch'],
      ['projects', 'Projects Showcase', 'Manage student projects on /projects/'],
      ['resources', 'Resource Hub', 'Manage links, files & freshness status'],
      ['team', 'Team Directory', 'Manage members, departments & photos'],
      ['brand_portal', 'Brand Asset Portal (View)', 'Private brand guide, asset library, templates & design studios'],
      ['brand_portal_manage', 'Brand Portal (Upload & Manage)', 'Upload, tag & delete official assets in private storage'],
      ['id_studio', 'ID Card Portal', 'Separate private ID card gallery, photos & print PDFs']
    ]],
    ['Community & Passes', [
      ['badges', 'Member passes', 'Manage /member-badge/ passcodes'],
      ['member_profiles', 'Member profiles', 'Member Profiles Studio & overrides'],
      ['leaderboard', 'Leaderboard', 'Periods, point rules & award points'],
      ['easter_eggs', 'Easter Egg Hunt', 'Live console, prizes & prize wheel']
    ]],
    ['Administration', [
      ['audit', 'Activity log', 'Read-only organizer audit log'],
      ['settings', 'Site Settings', 'Socials, emails, copy & JSON backup'],
      ['access', 'Access & Permissions', 'Add/edit/remove organizers & checkboxes']
    ]]
  ];

  const ALL_KEYS = PERM_GROUPS.flatMap(([, items]) => items.map(([k]) => k));
  const LABEL_BY_KEY = Object.fromEntries(PERM_GROUPS.flatMap(([, items]) => items.map(([k, lbl]) => [k, lbl])));

  const PRESETS = {
    all: ALL_KEYS,
    events: ['events', 'registrations', 'attendance', 'certificates'],
    content: ['announcement', 'blog', 'projects', 'resources', 'team'],
    checkin: ['registrations', 'attendance'],
    none: []
  };

  function summaryBadges(u) {
    if (u.is_owner) {
      return '<span class="mc-perm-badge is-owner">Owner · Full Access</span>';
    }
    const granted = ALL_KEYS.filter((k) => !!u.permissions?.[k]);
    if (!granted.length) {
      return '<span class="mc-perm-badge is-none">Overview only (no edit tabs)</span>';
    }
    if (granted.length === ALL_KEYS.length) {
      return '<span class="mc-perm-badge is-owner">All sections</span>';
    }
    const shown = granted.slice(0, 4).map((k) => `<span class="mc-perm-badge">${esc(LABEL_BY_KEY[k] || k)}</span>`).join('');
    const more = granted.length > 4 ? `<span class="mc-perm-badge is-more">+${granted.length - 4} more</span>` : '';
    return shown + more;
  }

  function openEditor(row, onSaved) {
    const isNew = !row;
    const u = row || { email: '', display_name: '', note: '', is_owner: false, permissions: {} };
    const callerIsOwner = !!MC.isOwner;
    const lockOwnerField = !callerIsOwner;

    const checksHtml = PERM_GROUPS.map(([group, items]) => `
      <fieldset class="mc-perm-group">
        <legend>${esc(group)}</legend>
        <div class="mc-perm-grid">
          ${items.map(([key, label, desc]) => `
            <label class="mc-perm-check">
              <input type="checkbox" name="perm_${esc(key)}" value="${esc(key)}" ${u.permissions?.[key] ? 'checked' : ''} ${u.is_owner ? 'disabled' : ''}>
              <span><b>${esc(label)}</b><small>${esc(desc)}</small></span>
            </label>
          `).join('')}
        </div>
      </fieldset>
    `).join('');

    const body = `
      <form id="mc-access-form" class="mc-stack" style="gap:16px">
        <div class="two-fields">
          <label>Email <span class="req" style="color:var(--red,#ea4335)">*</span>
            <input type="email" name="email" value="${esc(u.email)}" placeholder="member@sru.edu.in" ${isNew ? 'required' : 'readonly'} autocomplete="off">
          </label>
          <label>Display Name
            <input type="text" name="display_name" value="${esc(u.display_name || '')}" placeholder="e.g. Asha Rao">
          </label>
        </div>
        <label>Role Label / Note (optional)
          <input type="text" name="note" value="${esc(u.note || '')}" placeholder="e.g. Events Volunteer, Content Lead">
        </label>
        <label class="mc-perm-owner-box">
          <input type="checkbox" name="is_owner" id="mc-acc-owner" ${u.is_owner ? 'checked' : ''} ${lockOwnerField ? 'disabled' : ''}>
          <span><b>Owner (Full Access)</b><small>Bypasses individual checkboxes and can manage all Mission Control users and settings.${lockOwnerField ? ' Only an Owner can change this.' : ''}</small></span>
        </label>
        <div id="mc-perm-section" ${u.is_owner ? 'style="opacity:.55"' : ''}>
          <div class="mc-perm-presets">
            <span class="muted small" style="margin-right:4px">Quick presets:</span>
            <button type="button" class="button-outline mc-preset-btn" data-preset="events">Events Team</button>
            <button type="button" class="button-outline mc-preset-btn" data-preset="content">Content Team</button>
            <button type="button" class="button-outline mc-preset-btn" data-preset="checkin">Door Check-in</button>
            <button type="button" class="button-outline mc-preset-btn" data-preset="all">All</button>
            <button type="button" class="button-outline mc-preset-btn" data-preset="none">Clear</button>
          </div>
          ${checksHtml}
        </div>
        <div id="mc-access-msg" aria-live="polite"></div>
      </form>
    `;

    const footer = `
      ${!isNew && (!u.is_owner || callerIsOwner) ? `<button type="button" class="danger" id="mc-acc-remove">${icon('trash')}Remove access</button>` : ''}
      <span class="grow"></span>
      <button type="button" class="button-outline" data-close>Cancel</button>
      <button type="submit" form="mc-access-form" id="mc-acc-save">${isNew ? 'Add organizer' : 'Save permissions'}</button>
    `;

    const d = drawer.open({
      title: isNew ? 'Add Organizer & Permissions' : (u.display_name || u.email),
      subtitle: 'Changes apply in both Mission Control and Supabase Row Level Security immediately.',
      body,
      footer,
      wide: true
    });

    const form = $('#mc-access-form');
    const ownerCb = $('#mc-acc-owner', form);
    const permSection = $('#mc-perm-section', form);
    const permInputs = () => $$('input[name^="perm_"]', form);

    const syncOwnerState = () => {
      const isOw = !!ownerCb?.checked;
      permSection.style.opacity = isOw ? '.55' : '1';
      permInputs().forEach((cb) => {
        cb.disabled = isOw;
        if (isOw) cb.checked = true;
      });
    };
    ownerCb?.addEventListener('change', syncOwnerState);
    if (u.is_owner) syncOwnerState();

    $$('.mc-preset-btn', form).forEach((btn) => {
      btn.addEventListener('click', () => {
        if (ownerCb?.checked) return;
        const set = new Set(PRESETS[btn.dataset.preset] || []);
        permInputs().forEach((cb) => { cb.checked = set.has(cb.value); });
        d.markDirty();
      });
    });

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const saveBtn = $('#mc-acc-save');
      const msgEl = $('#mc-access-msg', form);
      const email = String(form.elements.email.value || '').trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        msgEl.innerHTML = MC.msg('Enter a valid email address.');
        return;
      }
      const isOwner = ownerCb ? !!ownerCb.checked : !!u.is_owner;
      const permissions = {};
      permInputs().forEach((cb) => { permissions[cb.value] = isOwner ? true : !!cb.checked; });

      saveBtn.disabled = true;
      msgEl.innerHTML = '';
      try {
        const { data, error } = await sb().rpc('admin_save_access', {
          p_email: email,
          p_display_name: form.elements.display_name.value.trim() || null,
          p_note: form.elements.note.value.trim() || null,
          p_is_owner: isOwner,
          p_permissions: permissions
        });
        if (error) throw error;
        if (data && data.ok === false) {
          msgEl.innerHTML = MC.msg(data.message || 'Could not save permissions.');
          saveBtn.disabled = false;
          return;
        }
        await audit(isNew ? 'create' : 'update', 'admin_whitelist_emails', email);
        toast(`Saved permissions for ${email}.`, true);
        d.close(true);
        await onSaved();
      } catch (err) {
        saveBtn.disabled = false;
        msgEl.innerHTML = MC.msg(authErrorText(err));
      }
    });

    $('#mc-acc-remove')?.addEventListener('click', async () => {
      const ok = await confirmDialog({
        title: `Remove ${u.email}?`,
        body: 'They will immediately lose access to Mission Control and all admin database tables.',
        confirm: 'Remove access',
        danger: true
      });
      if (!ok) return;
      try {
        const { data, error } = await sb().rpc('admin_delete_access', { p_email: u.email });
        if (error) throw error;
        if (data && data.ok === false) {
          toast(data.message || 'Could not remove user.');
          return;
        }
        await audit('delete', 'admin_whitelist_emails', u.email);
        toast(`Removed ${u.email}.`, true);
        d.close(true);
        await onSaved();
      } catch (err) {
        toast(authErrorText(err));
      }
    });
  }

  async function renderAccess() {
    let users = [];
    let migrationMissing = false;
    try {
      const { data, error } = await sb().rpc('admin_list_access');
      if (error) {
        if (/function .* does not exist|schema cache/i.test(error.message || '')) {
          migrationMissing = true;
        } else {
          throw error;
        }
      } else {
        users = data || [];
      }
    } catch (err) {
      if (/function .* does not exist|schema cache/i.test(err?.message || '')) migrationMissing = true;
      else throw err;
    }

    const headerAction = migrationMissing ? '' : `<button type="button" class="button" id="mc-acc-add">${icon('plus')}Add organizer</button>`;
    if (migrationMissing) {
      setWorkspace('Access & Permissions', `
        <div class="mc-sync-banner" style="background:rgba(251,188,4,0.12);border:1px solid rgba(251,188,4,0.45);border-radius:12px;padding:18px 20px">
          <b>Run the RBAC SQL Migration First</b>
          <p class="muted small" style="margin:6px 0 0;line-height:1.5">Run <code>supabase/migrations/20261221140000_admin_rbac_permissions.sql</code> in the Supabase SQL Editor to enable per-user permission checkboxes enforced by PostgreSQL Row Level Security.</p>
        </div>
      `);
      return;
    }

    const rowsHtml = users.map((u) => {
      const isSelf = u.email === String(MC.user?.email || '').toLowerCase();
      return `
        <li class="mc-item mc-acc-row">
          <div class="mc-item-main">
            <b>${esc(u.display_name || u.email)}${isSelf ? ' <span class="tag blue">You</span>' : ''}</b>
            <small>${esc(u.email)}${u.note ? ` · ${esc(u.note)}` : ''}</small>
            <div class="mc-perm-badges">${summaryBadges(u)}</div>
          </div>
          <div class="mc-item-actions">
            <button type="button" class="button-outline" data-acc-edit="${esc(u.email)}">${icon('edit')}Edit access</button>
          </div>
        </li>
      `;
    }).join('');

    setWorkspace('Access & Permissions', `
      <p class="mc-lead">Control exactly which Mission Control sections each whitelisted organizer can open and edit. Permissions are enforced in <b>both</b> this dashboard and Supabase Row Level Security.</p>
      <div class="mc-sync-banner" style="background:color-mix(in srgb,#4285f4 7%,var(--surface));border:1px solid color-mix(in srgb,#4285f4 24%,var(--line));border-radius:12px;padding:12px 16px;margin-bottom:16px;font-size:13px;line-height:1.5">
        <b>Tip for Auth0 logins:</b> When adding a new organizer email here, also add the same email to <code>ALLOWED_EMAILS</code> in your Auth0 Post-Login Action (or remove the deny block once you open Auth0 to member logins).
      </div>
      <ul class="mc-list" id="mc-acc-list">
        ${rowsHtml || '<li class="mc-item"><div class="mc-item-main"><b>No organizers found.</b></div></li>'}
      </ul>
    `, headerAction);

    $('#mc-acc-add')?.addEventListener('click', () => openEditor(null, renderAccess));
    $('#mc-acc-list')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-acc-edit]');
      if (!btn) return;
      const found = users.find((u) => u.email === btn.dataset.accEdit);
      if (found) openEditor(found, renderAccess);
    });
  }

  MC.pages.access = renderAccess;
})();
