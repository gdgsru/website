/* GDG SRU · Student & Visitor UX Progressive Enhancement Layer
 * Handles:
 *   #2  Live seat badges on /events/ cards
 *   #3  Offline saved boarding pass shortcut on /events/ & /events/register/
 *   #5  Session prerequisites & "What to bring" checklist on /event.html
 *   #7  "Start here" 3-step onboarding strip on /join/
 *   #8  Interactive FAQ accordion on /join/
 *   #9  Compact mobile sticky RSVP bar on /event.html
 *   #10 Beginner -> Intermediate -> Advanced learning tracks on /resources/
 *   #11 "Report broken / outdated link" modal on /resources/
 *   #12 Student "Submit a Project" / "Write a Blog" modal (Pending Review queue)
 *   #13 Local bookmarks ("Save for later") on /resources/, /events/, /blog/
 *   #15 Certificate status guide & troubleshooting checklist on /certificates/
 *   #16 Transparent Leaderboard rules modal ("How points work") on /leaderboard/
 *   #17 Cross-link /team/ member cards to their talks/workshops & blog stories
 *   #20 Anonymous "Suggest a Workshop / Topic" box + live voting on /join/ & /events/
 *
 * Safe progressive enhancement: gracefully degrades if Supabase tables aren't migrated yet.
 */
(() => {
  'use strict';

  const BOOKMARKS_KEY = 'gdg_bookmarks_v1';
  const VOTED_KEY = 'gdg_topic_votes_v1';

  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));

  const safeUrl = (v) => {
    const s = String(v || '').trim();
    if (!s) return '';
    if (s.startsWith('/') && !s.startsWith('//')) return s;
    try {
      const u = new URL(s);
      return ['https:', 'http:'].includes(u.protocol) ? u.href : '';
    } catch {
      return '';
    }
  };

  function getSb() {
    if (window.supabaseClient) return window.supabaseClient;
    const url = window.SUPABASE_URL;
    const key = window.SUPABASE_ANON_KEY;
    if (!url || !key || !window.supabase?.createClient) return null;
    try {
      window.supabaseClient = window.supabase.createClient(url, key);
      return window.supabaseClient;
    } catch {
      return null;
    }
  }

  let toastTimer = null;
  function toast(text) {
    let el = document.getElementById('sux-toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'sux-toast';
      el.className = 'sux-toast';
      el.setAttribute('role', 'status');
      el.setAttribute('aria-live', 'polite');
      document.body.appendChild(el);
    }
    el.textContent = text;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.hidden = true; }, 2800);
  }

  function openModal({ title, subtitle = '', bodyHtml, onMount }) {
    const existing = document.querySelector('.sux-overlay');
    if (existing) existing.remove();
    const prevFocus = document.activeElement;
    const overlay = document.createElement('div');
    overlay.className = 'sux-overlay';
    overlay.innerHTML = `
      <div class="sux-modal" role="dialog" aria-modal="true" aria-label="${esc(title)}">
        <div class="sux-modal-head">
          <div>
            <h3>${esc(title)}</h3>
            ${subtitle ? `<p class="sux-sub">${esc(subtitle)}</p>` : ''}
          </div>
          <button type="button" class="sux-close" aria-label="Close dialog">✕</button>
        </div>
        <div class="sux-modal-body">${bodyHtml}</div>
      </div>`;
    const close = () => {
      document.removeEventListener('keydown', onKey);
      overlay.remove();
      prevFocus?.focus?.();
    };
    const onKey = (e) => { if (e.key === 'Escape') close(); };
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay || e.target.closest('.sux-close')) close();
    });
    document.addEventListener('keydown', onKey);
    document.body.appendChild(overlay);
    overlay.querySelector('.sux-close')?.focus();
    if (typeof onMount === 'function') onMount(overlay, close);
    return { overlay, close };
  }

  /* ---------- #13 Local Bookmarks (no login) ---------- */
  function loadBookmarks() {
    try {
      const arr = JSON.parse(localStorage.getItem(BOOKMARKS_KEY) || '[]');
      return Array.isArray(arr) ? arr : [];
    } catch {
      return [];
    }
  }
  function saveBookmarks(list) {
    try { localStorage.setItem(BOOKMARKS_KEY, JSON.stringify(list.slice(0, 80))); } catch (_) {}
    updateSavedFab();
  }
  function isBookmarked(id) {
    return loadBookmarks().some((x) => x.id === id);
  }
  function toggleBookmark(item) {
    const list = loadBookmarks();
    const idx = list.findIndex((x) => x.id === item.id);
    let saved = false;
    if (idx >= 0) {
      list.splice(idx, 1);
    } else {
      list.unshift({
        id: item.id,
        title: String(item.title || 'Saved item').slice(0, 140),
        type: item.type || 'link',
        url: safeUrl(item.url) || location.pathname,
        savedAt: new Date().toISOString()
      });
      saved = true;
    }
    saveBookmarks(list);
    toast(saved ? 'Saved for later on this device' : 'Removed from saved items');
    return saved;
  }

  function openSavedDrawer() {
    const list = loadBookmarks();
    const bodyHtml = list.length
      ? `<div class="sux-saved-list">${list.map((b) => `
          <div class="sux-saved-item" data-bm-id="${esc(b.id)}">
            <div>
              <a href="${esc(safeUrl(b.url) || '#')}" ${/^https?:/.test(b.url || '') ? 'target="_blank" rel="noopener noreferrer"' : ''}>${esc(b.title)}</a>
              <small>${esc(b.type)}</small>
            </div>
            <button type="button" class="sux-btn sux-btn-sm sux-btn-danger" data-bm-remove="${esc(b.id)}" aria-label="Remove ${esc(b.title)}">Remove</button>
          </div>`).join('')}</div>
          <div style="margin-top:14px;display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">
            <span class="sux-sub" style="margin:0;font-size:12.5px">Stored only in this browser.</span>
            <button type="button" class="sux-btn sux-btn-sm sux-btn-danger" data-bm-clear>Clear all</button>
          </div>`
      : `<p class="sux-sub">Nothing saved yet. Tap <b>Save</b> on any event, resource, or blog story to keep a quick list right on this device — no login needed.</p>`;

    openModal({
      title: `Saved for later (${list.length})`,
      subtitle: 'Quick local bookmarks — no account required.',
      bodyHtml,
      onMount: (overlay, close) => {
        overlay.querySelectorAll('[data-bm-remove]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const id = btn.dataset.bmRemove;
            const next = loadBookmarks().filter((x) => x.id !== id);
            saveBookmarks(next);
            btn.closest('[data-bm-id]')?.remove();
            syncBookmarkButtons();
            if (!next.length) { close(); openSavedDrawer(); }
          });
        });
        overlay.querySelector('[data-bm-clear]')?.addEventListener('click', () => {
          saveBookmarks([]);
          syncBookmarkButtons();
          close();
          toast('Cleared all saved items');
        });
      }
    });
  }

  function updateSavedFab() {
    const route = document.body?.dataset?.route || '';
    const allowed = ['events', 'perks', 'blogs', 'projects', 'event-detail', 'join'];
    if (!allowed.includes(route)) return;
    const count = loadBookmarks().length;
    let fab = document.getElementById('sux-saved-fab');
    if (!count && !['events', 'perks', 'blogs'].includes(route)) {
      if (fab) fab.hidden = true;
      return;
    }
    if (!fab) {
      fab = document.createElement('button');
      fab.type = 'button';
      fab.id = 'sux-saved-fab';
      fab.className = 'sux-saved-fab';
      fab.setAttribute('aria-label', 'Open saved bookmarks');
      fab.addEventListener('click', openSavedDrawer);
      document.body.appendChild(fab);
    }
    fab.hidden = false;
    fab.innerHTML = `<span aria-hidden="true">🔖</span><span>Saved</span><span class="sux-saved-count">${count}</span>`;
  }

  function syncBookmarkButtons() {
    const ids = new Set(loadBookmarks().map((b) => b.id));
    document.querySelectorAll('[data-sux-bookmark]').forEach((btn) => {
      const saved = ids.has(btn.dataset.suxBookmark);
      const nextText = saved ? '✓ Saved' : '🔖 Save';
      if (btn.classList.contains('is-saved') !== saved) btn.classList.toggle('is-saved', saved);
      if (btn.getAttribute('aria-pressed') !== String(saved)) btn.setAttribute('aria-pressed', String(saved));
      if (btn.textContent !== nextText) btn.textContent = nextText;
    });
  }

  /* ---------- #11 Report Broken / Outdated Link Modal ---------- */
  function openReportModal(title, url, id) {
    openModal({
      title: 'Report a resource link',
      subtitle: title || 'Help us keep the Resource Hub fresh and accurate.',
      bodyHtml: `
        <form class="sux-form" id="sux-report-form">
          <label>What looks wrong?
            <select name="reason" required>
              <option value="broken_link">Link is broken / 404</option>
              <option value="outdated">Content or steps are outdated</option>
              <option value="paywalled">No longer free / now paywalled</option>
              <option value="other">Other issue</option>
            </select>
          </label>
          <label>Short note (optional)
            <textarea name="note" maxlength="600" placeholder="e.g. Redirects to login wall or student perk expired"></textarea>
          </label>
          <div id="sux-report-status" class="sux-status" hidden></div>
          <button type="submit" class="sux-btn sux-btn-primary">Send report →</button>
        </form>`,
      onMount: (overlay) => {
        const form = overlay.querySelector('#sux-report-form');
        const status = overlay.querySelector('#sux-report-status');
        form?.addEventListener('submit', async (e) => {
          e.preventDefault();
          const btn = form.querySelector('button[type="submit"]');
          btn.disabled = true;
          status.hidden = true;
          const sb = getSb();
          if (!sb) {
            status.hidden = false;
            status.className = 'sux-status err';
            status.textContent = 'Offline right now. Please try again later or email gdg@sru.edu.in.';
            btn.disabled = false;
            return;
          }
          const { error } = await sb.from('resource_link_reports').insert({
            resource_id: id || null,
            resource_title: String(title || 'Resource').slice(0, 180),
            resource_url: safeUrl(url) || null,
            reason: form.elements.reason.value,
            note: form.elements.note.value.trim() || null,
            status: 'open'
          });
          if (error) {
            status.hidden = false;
            status.className = 'sux-status err';
            status.textContent = /does not exist|schema cache|42P01/i.test(String(error.message || ''))
              ? 'Thanks for flagging! The report queue migration is pending — please let organizers know on Discord for now.'
              : 'Could not send report right now. Please try again.';
          } else {
            status.hidden = false;
            status.className = 'sux-status ok';
            status.textContent = 'Thanks! Sent to the GDG SRU team for review.';
            form.reset();
          }
          btn.disabled = false;
        });
      }
    });
  }

  /* ---------- #12 Submit a Project / Write a Blog Modal ---------- */
  function openSubmissionModal(defaultKind = 'project') {
    const isProject = defaultKind === 'project';
    openModal({
      title: isProject ? 'Submit a student project' : 'Pitch or write a blog story',
      subtitle: 'Goes into the organizer Pending Review queue in Mission Control.',
      bodyHtml: `
        <form class="sux-form" id="sux-submit-form">
          <div class="sux-form-row">
            <label>Submission type
              <select name="kind">
                <option value="project" ${isProject ? 'selected' : ''}>Student Project</option>
                <option value="blog" ${!isProject ? 'selected' : ''}>Blog Post / Story</option>
              </select>
            </label>
            <label>Your name *
              <input name="author_name" required minlength="2" maxlength="120" placeholder="e.g. Asha Rao">
            </label>
          </div>
          <label>SRU or contact email *
            <input name="author_email" type="email" required maxlength="160" placeholder="e.g. asha@sru.edu.in">
          </label>
          <label>Title *
            <input name="title" required minlength="3" maxlength="140" placeholder="${isProject ? 'e.g. Campus Shuttle Tracker' : 'e.g. How we deployed Gemini on Cloud Run'}">
          </label>
          <div class="sux-form-row">
            <label>Live Demo / Article URL
              <input name="url" type="url" maxlength="500" placeholder="https://...">
            </label>
            <label>GitHub Repo URL (optional)
              <input name="repo_url" type="url" maxlength="500" placeholder="https://github.com/...">
            </label>
          </div>
          <label>Tags (comma separated)
            <input name="tags" maxlength="200" placeholder="Web, AI, Cloud, Flutter">
          </label>
          <label>Short summary / pitch *
            <textarea name="description" required minlength="10" maxlength="2000" placeholder="What did you build or what would you like to write about?"></textarea>
          </label>
          <p class="sux-privacy-note" style="margin:0">Your email is visible only to chapter organizers reviewing submissions — never published publicly.</p>
          <div id="sux-sub-status" class="sux-status" hidden></div>
          <button type="submit" class="sux-btn sux-btn-primary">Submit for review →</button>
        </form>`,
      onMount: (overlay) => {
        const form = overlay.querySelector('#sux-submit-form');
        const status = overlay.querySelector('#sux-sub-status');
        form?.addEventListener('submit', async (e) => {
          e.preventDefault();
          const btn = form.querySelector('button[type="submit"]');
          btn.disabled = true;
          status.hidden = true;
          const sb = getSb();
          if (!sb) {
            status.hidden = false;
            status.className = 'sux-status err';
            status.textContent = 'Connection unavailable right now. Please try again shortly.';
            btn.disabled = false;
            return;
          }
          const tags = form.elements.tags.value.split(',').map((t) => t.trim()).filter(Boolean).slice(0, 8);
          const { error } = await sb.from('community_submissions').insert({
            kind: form.elements.kind.value,
            title: form.elements.title.value.trim(),
            url: safeUrl(form.elements.url.value) || null,
            repo_url: safeUrl(form.elements.repo_url.value) || null,
            description: form.elements.description.value.trim(),
            author_name: form.elements.author_name.value.trim(),
            author_email: form.elements.author_email.value.trim().toLowerCase(),
            tags,
            status: 'pending'
          });
          if (error) {
            status.hidden = false;
            status.className = 'sux-status err';
            status.textContent = /does not exist|schema cache|42P01/i.test(String(error.message || ''))
              ? 'Submissions queue is being enabled by organizers. Share your link on Discord in the meantime!'
              : 'Could not submit right now. Please check all fields and try again.';
          } else {
            status.hidden = false;
            status.className = 'sux-status ok';
            status.textContent = 'Submitted! Your entry is now in the organizer review queue.';
            form.reset();
          }
          btn.disabled = false;
        });
      }
    });
  }

  /* ---------- #20 Topic Suggestions & Voting Section ---------- */
  function readVotedIds() {
    try { return new Set(JSON.parse(localStorage.getItem(VOTED_KEY) || '[]')); }
    catch { return new Set(); }
  }
  function saveVotedIds(set) {
    try { localStorage.setItem(VOTED_KEY, JSON.stringify([...set])); } catch (_) {}
  }

  async function mountTopicSuggestions(mountParent) {
    if (!mountParent || mountParent.querySelector('[data-sux-topics]')) return;
    const sec = document.createElement('section');
    sec.className = 'sux-section';
    sec.dataset.suxTopics = '1';
    sec.innerHTML = `
      <div class="sux-head">
        <div>
          <span class="sux-kicker">Community Wishlist</span>
          <h2>Suggest a Workshop or Topic</h2>
          <p>Vote on what we should host next or pitch a session anonymously — no login needed.</p>
        </div>
      </div>
      <form class="sux-form" id="sux-topic-form">
        <div class="sux-form-row">
          <label>Session / Workshop idea *
            <input name="title" required minlength="4" maxlength="120" placeholder="e.g. Build a RAG chatbot with Gemini & Supabase">
          </label>
          <label>Track
            <select name="track">
              <option value="AI & ML">AI &amp; ML</option>
              <option value="Web">Web</option>
              <option value="Cloud">Cloud</option>
              <option value="Android / Flutter">Android / Flutter</option>
              <option value="Career / Git">Career / Git</option>
              <option value="General" selected>General</option>
            </select>
          </label>
        </div>
        <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap">
          <button type="submit" class="sux-btn sux-btn-primary">Post suggestion →</button>
          <span class="sux-sub" style="margin:0;font-size:12.5px">Completely anonymous · No email collected</span>
        </div>
        <div id="sux-topic-status" class="sux-status" hidden></div>
      </form>
      <div class="sux-topics-list" id="sux-topics-list">
        <p class="sux-sub" style="margin:0">Loading community ideas…</p>
      </div>`;
    mountParent.appendChild(sec);

    const listEl = sec.querySelector('#sux-topics-list');
    const form = sec.querySelector('#sux-topic-form');
    const status = sec.querySelector('#sux-topic-status');

    async function loadTopics() {
      const sb = getSb();
      if (!sb) {
        listEl.innerHTML = `<p class="sux-sub" style="margin:0">Connect online to browse and vote on workshop ideas.</p>`;
        return;
      }
      const { data, error } = await sb.from('topic_suggestions')
        .select('id,title,track,votes,status')
        .in('status', ['open', 'planned', 'done'])
        .order('votes', { ascending: false })
        .order('created_at', { ascending: false })
        .limit(12);
      if (error) {
        listEl.innerHTML = `<p class="sux-sub" style="margin:0">Workshop voting opens soon once organizers enable the topic board.</p>`;
        return;
      }
      if (!data?.length) {
        listEl.innerHTML = `<p class="sux-sub" style="margin:0">No suggestions yet — be the first to pitch a workshop topic!</p>`;
        return;
      }
      const voted = readVotedIds();
      listEl.innerHTML = data.map((t) => `
        <article class="sux-topic-card">
          <div class="sux-topic-meta">
            <b>${esc(t.title)}</b>
            <span>${esc(t.track)}${t.status === 'planned' ? ' · Planned' : t.status === 'done' ? ' · Hosted' : ''}</span>
          </div>
          <button type="button" class="sux-vote-btn${voted.has(t.id) ? ' is-voted' : ''}" data-topic-vote="${esc(t.id)}" ${voted.has(t.id) || t.status === 'done' ? 'disabled' : ''} aria-label="Upvote ${esc(t.title)}">
            ▲ <span>${Number(t.votes || 0)}</span>
          </button>
        </article>`).join('');

      listEl.querySelectorAll('[data-topic-vote]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const id = btn.dataset.topicVote;
          if (!id) return;
          btn.disabled = true;
          const { data: res, error: vErr } = await sb.rpc('vote_topic_suggestion', { p_id: id });
          if (!vErr && res?.ok) {
            const set = readVotedIds();
            set.add(id);
            saveVotedIds(set);
            btn.classList.add('is-voted');
            const sp = btn.querySelector('span');
            if (sp) sp.textContent = String(res.votes);
            toast('Vote counted!');
          } else {
            btn.disabled = false;
            toast('Could not record vote right now.');
          }
        });
      });
    }

    form?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const sb = getSb();
      status.hidden = true;
      if (!sb) {
        status.hidden = false;
        status.className = 'sux-status err';
        status.textContent = 'Offline right now. Please try again later.';
        return;
      }
      const btn = form.querySelector('button[type="submit"]');
      btn.disabled = true;
      const { error } = await sb.from('topic_suggestions').insert({
        title: form.elements.title.value.trim(),
        track: form.elements.track.value,
        votes: 1,
        status: 'open'
      });
      if (error) {
        status.hidden = false;
        status.className = 'sux-status err';
        status.textContent = /does not exist|schema cache|42P01/i.test(String(error.message || ''))
          ? 'Topic board is being enabled by organizers. Share your idea on Discord for now!'
          : 'Could not post suggestion. Please try again.';
      } else {
        status.hidden = false;
        status.className = 'sux-status ok';
        status.textContent = 'Added! Your topic suggestion is now live for voting.';
        form.reset();
        await loadTopics();
      }
      btn.disabled = false;
    });

    loadTopics();
  }

  /* ---------- #7 & #8 /join/ Start Here + FAQ ---------- */
  function enhanceJoin() {
    const main = document.querySelector('main#app');
    if (!main || main.querySelector('[data-sux-join]')) return;
    const wrap = document.createElement('div');
    wrap.dataset.suxJoin = '1';
    wrap.innerHTML = `
      <section class="sux-section" aria-label="Start here guide">
        <div class="sux-head">
          <div>
            <span class="sux-kicker">Start Here · New Students</span>
            <h2>Three easy steps to join GDG SRU</h2>
            <p>Zero prior experience required — whether you're a first-year student or already shipping projects.</p>
          </div>
        </div>
        <div class="sux-start-grid">
          <div class="sux-step-card">
            <span class="sux-step-num">1</span>
            <h3>RSVP to one beginner session</h3>
            <p>Pick any upcoming workshop or study jam and grab your instant QR check-in pass.</p>
            <a class="sux-btn sux-btn-sm sux-btn-primary" href="/events/">Browse Events →</a>
          </div>
          <div class="sux-step-card">
            <span class="sux-step-num">2</span>
            <h3>Hop into the Discord</h3>
            <p>Meet mentors, ask coding doubts, find hackathon teammates, and hear about seat drops first.</p>
            <a class="sux-btn sux-btn-sm" href="https://discord.gg/htSJMNcdZs" target="_blank" rel="noopener noreferrer">Join Discord ↗</a>
          </div>
          <div class="sux-step-card">
            <span class="sux-step-num">3</span>
            <h3>Learn, build &amp; earn credit</h3>
            <p>Explore free cloud/AI student perks, claim verified certificates, and submit projects to the showcase.</p>
            <a class="sux-btn sux-btn-sm" href="/resources/">Open Resource Hub →</a>
          </div>
        </div>
      </section>
      <section class="sux-section" aria-label="Frequently asked questions">
        <div class="sux-head">
          <div>
            <span class="sux-kicker">FAQ</span>
            <h2>Common questions</h2>
          </div>
        </div>
        <div class="sux-faq">
          <details><summary>Do I need coding experience to join GDG on Campus SR University?</summary><p>Not at all. Most workshops start from scratch with beginner-friendly tracks across Web, Cloud, Android, and AI.</p></details>
          <details><summary>Is there any membership fee?</summary><p>No — GDG SRU events, workshops, and community membership are 100% free for SR University students.</p></details>
          <details><summary>How do I get my event certificate?</summary><p>Check in with your QR pass at the event. Once organizers publish the attendance roster (usually within 48 hours), claim your certificate on the <a href="/certificates/">Certificates</a> page.</p></details>
          <details><summary>What if a workshop is full?</summary><p>Join the waitlist directly on the event registration page. We notify waitlisted students whenever seats open up or we announce a repeat session.</p></details>
          <details><summary>Can I submit a project or write a blog post?</summary><p>Yes! Use the Submit button on the <a href="/projects/">Projects</a> or <a href="/blog/">Blog</a> page. Every submission goes straight into our organizer review queue.</p></details>
        </div>
      </section>`;
    main.appendChild(wrap);
    mountTopicSuggestions(main);
  }

  /* ---------- #10, #11, #13 /resources/ ---------- */
  function enhanceResources() {
    const main = document.querySelector('main#app');
    if (!main) return;
    if (!main.querySelector('[data-sux-tracks]')) {
      const tracks = document.createElement('section');
      tracks.className = 'sux-section';
      tracks.dataset.suxTracks = '1';
      tracks.innerHTML = `
        <div class="sux-head">
          <div>
            <span class="sux-kicker">Guided Paths</span>
            <h2>Learning Tracks</h2>
            <p>Not sure where to begin? Follow a curated progression from your first commit to cloud deployment.</p>
          </div>
        </div>
        <div class="sux-tracks-grid">
          <div class="sux-track-card">
            <span class="sux-track-level is-beg">Beginner</span>
            <h3>Foundations &amp; Tooling</h3>
            <ul>
              <li><a href="https://education.github.com/pack" target="_blank" rel="noopener noreferrer">GitHub Student Developer Pack</a></li>
              <li><a href="https://skills.github.com/" target="_blank" rel="noopener noreferrer">Git &amp; Pull Request Skills</a></li>
              <li><a href="https://developer.mozilla.org/en-US/docs/Learn_web_development" target="_blank" rel="noopener noreferrer">MDN Web Foundations</a></li>
            </ul>
          </div>
          <div class="sux-track-card">
            <span class="sux-track-level is-int">Intermediate</span>
            <h3>Cloud, Mobile &amp; APIs</h3>
            <ul>
              <li><a href="https://www.cloudskillsboost.google/" target="_blank" rel="noopener noreferrer">Google Cloud Skills Boost</a></li>
              <li><a href="https://firebase.google.com/docs" target="_blank" rel="noopener noreferrer">Firebase Auth &amp; Hosting</a></li>
              <li><a href="https://developer.android.com/courses" target="_blank" rel="noopener noreferrer">Android Basics with Compose</a></li>
            </ul>
          </div>
          <div class="sux-track-card">
            <span class="sux-track-level is-adv">Advanced</span>
            <h3>AI Apps &amp; Production</h3>
            <ul>
              <li><a href="https://aistudio.google.com/" target="_blank" rel="noopener noreferrer">Google AI Studio &amp; Gemini API</a></li>
              <li><a href="https://cloud.google.com/run/docs" target="_blank" rel="noopener noreferrer">Serverless APIs on Cloud Run</a></li>
              <li><a href="https://github.com/gdgsru" target="_blank" rel="noopener noreferrer">Contribute to GDG SRU Repos</a></li>
            </ul>
          </div>
        </div>`;
      main.appendChild(tracks);
    }

    const decorateCards = () => {
      let added = 0;
      main.querySelectorAll('.res-card-wrap').forEach((wrap, idx) => {
        if (wrap.querySelector('.sux-card-actions')) return;
        const titleEl = wrap.querySelector('h3, h4, .bs-spot-title, .g16-title');
        const linkEl = wrap.querySelector('a[href^="http"]');
        const title = (titleEl?.textContent || `Resource ${idx + 1}`).trim();
        const url = linkEl?.href || '/resources/';
        const id = `res:${title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 60)}`;
        const bar = document.createElement('div');
        bar.className = 'sux-card-actions';
        bar.innerHTML = `
          <button type="button" class="sux-chip-btn" data-sux-bookmark="${esc(id)}" aria-pressed="${isBookmarked(id)}">${isBookmarked(id) ? '✓ Saved' : '🔖 Save'}</button>
          <button type="button" class="sux-chip-btn" data-sux-report="1">Flag outdated / broken</button>`;
        bar.querySelector('[data-sux-bookmark]')?.addEventListener('click', (e) => {
          e.stopPropagation();
          toggleBookmark({ id, title, type: 'resource', url });
          syncBookmarkButtons();
        });
        bar.querySelector('[data-sux-report]')?.addEventListener('click', (e) => {
          e.stopPropagation();
          openReportModal(title, url, id);
        });
        wrap.appendChild(bar);
        added++;
      });
      if (added) syncBookmarkButtons();
    };
    decorateCards();
    let resTimer = null;
    const obs = new MutationObserver(() => {
      clearTimeout(resTimer);
      resTimer = setTimeout(decorateCards, 120);
    });
    obs.observe(main, { childList: true, subtree: true });
    setTimeout(() => obs.disconnect(), 10000);
  }

  /* ---------- #12 Projects & Blog CTA + #13 Blog bookmarks ---------- */
  function enhanceProjects() {
    const main = document.querySelector('main#app');
    if (!main || main.querySelector('[data-sux-submit-cta]')) return;
    const sec = document.createElement('section');
    sec.className = 'sux-section';
    sec.dataset.suxSubmitCta = '1';
    sec.innerHTML = `
      <div class="sux-cta-bar">
        <div>
          <span class="sux-kicker">Showcase Your Build</span>
          <h2>Built something cool?</h2>
          <p class="sux-sub">Submit your hackathon project or open-source tool. Organizers review every entry in Mission Control.</p>
        </div>
        <button type="button" class="sux-btn sux-btn-primary" id="sux-open-project-submit">Submit a Project →</button>
      </div>`;
    sec.querySelector('#sux-open-project-submit')?.addEventListener('click', () => openSubmissionModal('project'));
    main.appendChild(sec);
  }

  function enhanceBlog() {
    const main = document.querySelector('main#app');
    if (!main) return;
    if (!main.querySelector('[data-sux-blog-cta]')) {
      const sec = document.createElement('section');
      sec.className = 'sux-section';
      sec.dataset.suxBlogCta = '1';
      sec.innerHTML = `
        <div class="sux-cta-bar">
          <div>
            <span class="sux-kicker">Student Voices</span>
            <h2>Have a story or tutorial to share?</h2>
            <p class="sux-sub">Pitch a write-up from your latest project, hackathon, or Google tech deep-dive.</p>
          </div>
          <button type="button" class="sux-btn sux-btn-primary" id="sux-open-blog-submit">Write a Blog →</button>
        </div>`;
      sec.querySelector('#sux-open-blog-submit')?.addEventListener('click', () => openSubmissionModal('blog'));
      main.appendChild(sec);
    }

    const addBlogBookmarks = () => {
      main.querySelectorAll('article, .blog-card, .bs-spot').forEach((card, idx) => {
        if (card.querySelector('[data-sux-bookmark]')) return;
        const t = card.querySelector('h3, h4, .bs-spot-title');
        const a = card.querySelector('a[href]');
        if (!t || !a) return;
        const title = t.textContent.trim();
        const url = a.href;
        const id = `blog:${title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 60)}-${idx}`;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'sux-chip-btn';
        btn.style.marginTop = '8px';
        btn.dataset.suxBookmark = id;
        btn.textContent = isBookmarked(id) ? '✓ Saved' : '🔖 Save';
        btn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          toggleBookmark({ id, title, type: 'blog', url });
          syncBookmarkButtons();
        });
        card.appendChild(btn);
      });
      syncBookmarkButtons();
    };
    setTimeout(addBlogBookmarks, 900);
    setTimeout(addBlogBookmarks, 2600);
  }

  /* ---------- #2 Seat Badges, #3 Saved Pass Banner, #13 Bookmarks, #20 Topics on /events/ ---------- */
  async function enhanceEvents() {
    const main = document.querySelector('main#app');
    if (!main) return;

    // #3 Saved offline pass shortcut
    try {
      const savedPasses = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith('gdg_reg_pass_v1_')) {
          const val = JSON.parse(localStorage.getItem(k) || 'null');
          if (val?.ticket_code) savedPasses.push(val);
        }
      }
      if (savedPasses.length && !main.querySelector('[data-sux-saved-pass]')) {
        const banner = document.createElement('section');
        banner.className = 'sux-section';
        banner.dataset.suxSavedPass = '1';
        banner.style.padding = '14px 18px';
        const latest = savedPasses[0];
        const slug = latest?.event?.slug || '';
        banner.innerHTML = `
          <div class="sux-cta-bar">
            <div>
              <span class="sux-offline-pill">✓ Offline Pass Saved</span>
              <span style="margin-left:10px;font-size:14px"><b>${esc(latest?.event?.title || 'Event pass')}</b> · Code: <code>${esc(latest.ticket_code)}</code></span>
            </div>
            <a class="sux-btn sux-btn-sm sux-btn-primary" href="/events/register/${slug ? `?slug=${encodeURIComponent(slug)}` : ''}">Open My Pass →</a>
          </div>`;
        main.prepend(banner);
      }
    } catch (_) {}

    // #2 Live seat badges (non-blocking)
    const sb = getSb();
    if (sb) {
      try {
        const [{ data: evs }, { data: counts }] = await Promise.all([
          sb.from('public_event_list').select('id,slug,title,max_capacity,end_at,registration_enabled'),
          sb.rpc('get_event_registration_counts')
        ]);
        const countMap = Object.fromEntries((Array.isArray(counts) ? counts : []).map((r) => [r.event_id, Number(r.confirmed_count || 0)]));
        const now = Date.now();
        const applyBadges = () => {
          if (!Array.isArray(evs)) return;
          main.querySelectorAll('a[href*="/event.html?slug="], a[href*="/events/register/?slug="]').forEach((a) => {
            const card = a.closest('article, .ev-card, .event-card, .bs-spot, .ef-card');
            if (!card || card.querySelector('.sux-seat-badge')) return;
            const m = (a.getAttribute('href') || '').match(/slug=([^&]+)/);
            if (!m) return;
            const slug = decodeURIComponent(m[1]);
            const ev = evs.find((x) => x.slug === slug);
            if (!ev || !ev.max_capacity || ev.registration_enabled === false) return;
            if (ev.end_at && new Date(ev.end_at).getTime() < now) return;
            const taken = countMap[ev.id] || 0;
            const left = Math.max(0, Number(ev.max_capacity) - taken);
            const badge = document.createElement('span');
            badge.className = `sux-seat-badge${left === 0 ? ' is-full' : left <= 10 ? ' is-low' : ''}`;
            badge.innerHTML = `<i aria-hidden="true"></i>${left === 0 ? 'Full · Waitlist open' : `${left} of ${ev.max_capacity} seats left`}`;
            card.appendChild(badge);
          });
          // #13 Bookmark buttons on event cards
          main.querySelectorAll('a[href*="/event.html?slug="]').forEach((a) => {
            const card = a.closest('article, .ev-card, .event-card');
            if (!card || card.querySelector('[data-sux-bookmark]')) return;
            const m = (a.getAttribute('href') || '').match(/slug=([^&]+)/);
            if (!m) return;
            const slug = decodeURIComponent(m[1]);
            const ev = evs?.find((x) => x.slug === slug);
            const title = ev?.title || card.querySelector('h3,h4')?.textContent?.trim() || slug;
            const id = `event:${slug}`;
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'sux-chip-btn';
            btn.style.margin = '6px 0 0 6px';
            btn.dataset.suxBookmark = id;
            btn.textContent = isBookmarked(id) ? '✓ Saved' : '🔖 Save';
            btn.addEventListener('click', (e) => {
              e.preventDefault();
              e.stopPropagation();
              toggleBookmark({ id, title, type: 'event', url: `/event.html?slug=${encodeURIComponent(slug)}` });
              syncBookmarkButtons();
            });
            card.appendChild(btn);
          });
          syncBookmarkButtons();
        };
        setTimeout(applyBadges, 700);
        setTimeout(applyBadges, 2000);
      } catch (_) {}
    }

    mountTopicSuggestions(main);
  }

  /* ---------- #5 Prerequisites & #9 Mobile Sticky RSVP Bar on /event.html ---------- */
  async function enhanceEventDetail() {
    const main = document.querySelector('main#app');
    if (!main) return;
    const params = new URLSearchParams(location.search);
    const slug = params.get('slug') || window.__GDG_EVENT_SLUG || '';
    if (!slug) return;
    const sb = getSb();
    if (!sb) return;
    let ev = null;
    try {
      const r = await sb.from('public_event_list')
        .select('id,title,slug,category,event_mode,start_at,end_at,registration_enabled,prerequisites')
        .eq('slug', slug)
        .maybeSingle();
      if (!r.error) ev = r.data;
      else {
        const r2 = await sb.from('public_event_list')
          .select('id,title,slug,category,event_mode,start_at,end_at,registration_enabled')
          .eq('slug', slug)
          .maybeSingle();
        ev = r2.data;
      }
    } catch (_) {}
    if (!ev) return;

    // #5 Prerequisites & What to bring
    const rawPrereq = String(ev.prerequisites || '').trim();
    const customItems = rawPrereq ? rawPrereq.split('\n').map((x) => x.trim()).filter(Boolean) : [];
    const items = customItems.length
      ? customItems.map((line) => ({ icon: '✓', title: line, sub: 'Organizer note' }))
      : [
          { icon: '💻', title: ev.event_mode === 'virtual' ? 'Stable internet & browser' : 'Laptop & charger', sub: 'Recommended for hands-on exercises' },
          { icon: '🔑', title: 'Google account', sub: 'For Cloud, Colab, or AI Studio labs' },
          { icon: '🪪', title: ev.event_mode === 'virtual' ? 'Discord access' : 'Student ID & QR pass', sub: ev.event_mode === 'virtual' ? 'For live Q&A and links' : 'Keep your offline pass ready at check-in' }
        ];
    if (!main.querySelector('[data-sux-prereq]')) {
      const sec = document.createElement('section');
      sec.className = 'sux-section';
      sec.dataset.suxPrereq = '1';
      sec.innerHTML = `
        <div class="sux-head">
          <div>
            <span class="sux-kicker">Session Prep</span>
            <h2>Prerequisites &amp; What to Bring</h2>
            <p>${customItems.length ? 'Listed by the session organizers.' : 'Quick recommended checklist before you arrive.'}</p>
          </div>
          <button type="button" class="sux-chip-btn" data-sux-bookmark="event:${esc(ev.slug)}">${isBookmarked(`event:${ev.slug}`) ? '✓ Saved' : '🔖 Save event'}</button>
        </div>
        <div class="sux-prereq-grid">
          ${items.map((it) => `
            <div class="sux-prereq-item">
              <span class="sux-prereq-icon" aria-hidden="true">${it.icon}</span>
              <div><b>${esc(it.title)}</b><span>${esc(it.sub)}</span></div>
            </div>`).join('')}
        </div>`;
      sec.querySelector('[data-sux-bookmark]')?.addEventListener('click', () => {
        toggleBookmark({ id: `event:${ev.slug}`, title: ev.title, type: 'event', url: `/event.html?slug=${encodeURIComponent(ev.slug)}` });
        syncBookmarkButtons();
      });
      main.appendChild(sec);
    }

    // #9 Compact Mobile Sticky RSVP bar
    const isPast = ev.end_at && new Date(ev.end_at).getTime() < Date.now();
    if (!isPast && !document.getElementById('sux-sticky-rsvp')) {
      const bar = document.createElement('div');
      bar.id = 'sux-sticky-rsvp';
      bar.className = 'sux-sticky-rsvp';
      bar.setAttribute('role', 'region');
      bar.setAttribute('aria-label', 'Quick registration bar');
      bar.innerHTML = `
        <div class="sux-sticky-rsvp-copy">
          <b>${esc(ev.title)}</b>
          <span>${ev.registration_enabled === false ? 'External RSVP portal' : 'Instant QR pass · Free'}</span>
        </div>
        <a class="sux-btn sux-btn-sm sux-btn-primary" href="/events/register/?slug=${encodeURIComponent(ev.slug)}">RSVP →</a>`;
      document.body.appendChild(bar);
      document.body.classList.add('has-sux-sticky-rsvp');
    }
  }

  /* ---------- #15 Certificates Status Guide + Troubleshooting ---------- */
  function enhanceCertificates() {
    const main = document.querySelector('main#app');
    if (!main || main.querySelector('[data-sux-cert-guide]')) return;
    const sec = document.createElement('section');
    sec.className = 'sux-section';
    sec.dataset.suxCertGuide = '1';
    sec.innerHTML = `
      <div class="sux-head">
        <div>
          <span class="sux-kicker">How It Works</span>
          <h2>Certificate Status Guide</h2>
        </div>
      </div>
      <div class="sux-cert-steps">
        <div class="sux-cert-step"><b>1. Check in</b><span>Scan your QR pass at the event desk.</span></div>
        <div class="sux-cert-step"><b>2. Roster published</b><span>Organizers upload verified attendance within ~48 hours.</span></div>
        <div class="sux-cert-step"><b>3. Claim here</b><span>Enter your exact registered name and roll number / email.</span></div>
        <div class="sux-cert-step"><b>4. Share &amp; verify</b><span>Download PDF/PNG, add to LinkedIn, or share your verify link.</span></div>
      </div>
      <div class="sux-faq">
        <details>
          <summary>Not finding my certificate?</summary>
          <p>Try these quick checks: (1) Confirm you checked in at the desk during the session. (2) Match the exact spelling used on your registration form. (3) Try your roll number without spaces (e.g., <code>26BCE1001</code>) or your college email. (4) If the event finished less than 48 hours ago, the roster may still be uploading. Still stuck? Email <a href="mailto:gdg@sru.edu.in">gdg@sru.edu.in</a> with the event name.</p>
        </details>
      </div>`;
    main.appendChild(sec);
  }

  /* ---------- #16 Leaderboard "How points work" rules drawer ---------- */
  function enhanceLeaderboard() {
    const main = document.querySelector('main#app');
    if (!main || main.querySelector('[data-sux-lb-rules]')) return;
    const bar = document.createElement('section');
    bar.className = 'sux-section';
    bar.dataset.suxLbRules = '1';
    bar.style.padding = '16px 20px';
    bar.innerHTML = `
      <div class="sux-cta-bar">
        <div>
          <span class="sux-kicker">Fair &amp; Transparent</span>
          <b style="font-size:15.5px">Curious how ranks and leagues are calculated?</b>
        </div>
        <button type="button" class="sux-btn sux-btn-sm sux-btn-primary" id="sux-open-lb-rules">How points work</button>
      </div>`;
    bar.querySelector('#sux-open-lb-rules')?.addEventListener('click', () => {
      openModal({
        title: 'How leaderboard points work',
        subtitle: 'Updated by GDG SRU organizers after verified event attendance & contributions.',
        bodyHtml: `
          <table class="sux-rules-table">
            <thead><tr><th>Activity</th><th>Points</th></tr></thead>
            <tbody>
              <tr><td>Hands-on workshop attendance</td><td class="sux-rules-pts">+5 pts</td></tr>
              <tr><td>Major event / study jam milestone</td><td class="sux-rules-pts">+10 pts</td></tr>
              <tr><td>Project showcase / large contribution</td><td class="sux-rules-pts">+20 pts</td></tr>
              <tr><td>Speaking / mentoring / blogging</td><td class="sux-rules-pts">+15–25 pts</td></tr>
            </tbody>
          </table>
          <p class="sux-sub" style="margin-top:14px"><b>Leagues:</b> Bronze (5+) · Silver (30+) · Gold (75+) · Diamond (150+).</p>
          <p class="sux-privacy-note">Only your name, points, and rank are public. Emails and roll numbers are never shown on the leaderboard.</p>`
      });
    });
    main.appendChild(bar);
  }

  /* ---------- #17 Cross-link Team cards to talks & blog stories ---------- */
  async function enhanceTeam() {
    const sb = getSb();
    if (!sb) return;
    try {
      const [{ data: evs }, { data: blogs }] = await Promise.all([
        sb.from('public_event_list').select('title,slug,speakers,speaker').limit(100),
        sb.from('public_blog_list').select('id,title,author,external_url,slug').limit(100)
          .then((r) => r.error ? sb.from('public_blog_list').select('id,title,author,external_url').limit(100) : r)
      ]);
      const attach = () => {
        document.querySelectorAll('.tm-card').forEach((card) => {
          if (card.querySelector('.sux-team-work')) return;
          const back = card.querySelector('.tm-face-back .tm-back-identity');
          const nameEl = card.querySelector('.tm-back-identity h3');
          if (!back || !nameEl) return;
          const name = nameEl.textContent.trim().toLowerCase();
          if (name.length < 3) return;
          const first = name.split(/\s+/)[0];
          const talks = (evs || []).filter((e) => {
            const sp = `${e.speakers || ''} ${e.speaker || ''}`.toLowerCase();
            return sp && (sp.includes(name) || (first.length >= 4 && sp.includes(first)));
          }).slice(0, 2);
          const posts = (blogs || []).filter((b) => {
            const au = String(b.author || '').toLowerCase();
            return au && (au.includes(name) || (first.length >= 4 && au.includes(first)));
          }).slice(0, 2);
          if (!talks.length && !posts.length) return;
          const wrap = document.createElement('div');
          wrap.className = 'sux-team-work';
          wrap.innerHTML = `<span class="sux-team-work-label">Talks &amp; Stories</span>` +
            talks.map((t) => `<a href="/event.html?slug=${encodeURIComponent(t.slug)}">Workshop: ${esc(t.title)}</a>`).join('') +
            posts.map((p) => `<a href="/post.html?slug=${encodeURIComponent(p.slug || p.id || p.title.toLowerCase().replace(/[^a-z0-9]+/g, '-'))}">Story: ${esc(p.title)}</a>`).join('');
          back.appendChild(wrap);
        });
      };
      setTimeout(attach, 900);
      setTimeout(attach, 2500);
    } catch (_) {}
  }

  /* ---------- Homepage Mini Discord Preview Switcher (synced with Mission Control) ---------- */
  const DC_DEFAULT_CFG = {
    enabled: true,
    server_name: 'GDG on Campus SRU',
    verified: true,
    invite_url: 'https://discord.gg/htSJMNcdZs',
    cta_label: 'Join Server',
    channels: [
      {
        slug: 'announcements',
        topic: 'Chapter updates, sessions & deadlines',
        messages: [
          { author: 'GDG Lead', initials: 'GL', color: 'b', tag: 'LEAD', time: 'Today at 10:15 AM', text: 'Open Source Initiative is coming up on @everyone Jan 11 — RSVP on the site to grab your QR pass.', reactions: '' },
          { author: 'Dev Team', initials: 'DT', color: 'g', tag: 'CORE', time: 'Today at 10:18 AM', text: "No prior pull requests needed. We'll walk through your first fork and PR live at the session.", reactions: '🚀 14, ❤️ 9' }
        ]
      },
      {
        slug: 'study-help',
        topic: 'Code doubts, Cloud labs & exam prep',
        messages: [
          { author: 'Ananya', initials: 'AN', color: 'y', tag: '', time: 'Yesterday at 8:42 PM', text: 'Anyone debugging their first Cloud Run Dockerfile? Happy to share my minimal template.', reactions: '' },
          { author: 'Rohan', initials: 'RH', color: 'r', tag: '', time: 'Yesterday at 8:49 PM', text: 'Drop the build log here — just got mine deployed without the port timeout error.', reactions: '🙏 6, 💡 4' }
        ]
      },
      {
        slug: 'project-teams',
        topic: 'Find builders, designers & hackathon squads',
        messages: [
          { author: 'Karthik', initials: 'KR', color: 'r', tag: '', time: 'Today at 9:05 AM', text: 'Looking for 1 UI/UX designer and 1 backend dev for our campus transit mini-app.', reactions: '' },
          { author: 'Meera', initials: 'MR', color: 'b', tag: '', time: 'Today at 9:12 AM', text: "Count me in for Figma! Let's sync in voice lounge after afternoon labs.", reactions: '🔥 8' }
        ]
      },
      {
        slug: 'events',
        topic: 'Session reminders, slides & check-in info',
        messages: [
          { author: 'GDG Bot', initials: 'GB', color: 'p', tag: 'APP', time: 'Today at 8:00 AM', text: 'Upcoming: Open Source Initiative · Mon, Jan 11 · 11:15 am IST · In-Person (Venue TBA)', reactions: '' },
          { author: 'Sneha', initials: 'SN', color: 'g', tag: '', time: 'Today at 8:24 AM', text: 'Bringing my laptop with Git already set up. See everyone there!', reactions: '✅ 21' }
        ]
      }
    ]
  };

  function dcSafeUrl(u) {
    const s = String(u || '').trim();
    return /^https:\/\//i.test(s) ? s : DC_DEFAULT_CFG.invite_url;
  }

  function dcFormatText(raw) {
    return esc(String(raw || ''))
      .replace(/@(everyone|here)\b/g, '<span class="dc-mention">@$1</span>');
  }

  function dcParseReacts(raw) {
    if (Array.isArray(raw)) return raw;
    return String(raw || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .map((chunk) => {
        const m = chunk.match(/^(.+?)\s+(\d+)$/);
        return m ? [m[1].trim(), Number(m[2])] : [chunk, ''];
      });
  }

  function dcNormalizeConfig(raw) {
    let parsed = raw;
    if (typeof raw === 'string') {
      try { parsed = JSON.parse(raw); } catch (_) { parsed = null; }
    }
    if (!parsed || typeof parsed !== 'object') return DC_DEFAULT_CFG;
    const channels = Array.isArray(parsed.channels) && parsed.channels.length
      ? parsed.channels.map((ch) => ({
          slug: String(ch?.slug || 'general').toLowerCase().replace(/^#+/, '').replace(/[^a-z0-9-_]+/g, '-').replace(/^-|-$/g, '') || 'general',
          topic: String(ch?.topic || '').trim(),
          messages: (Array.isArray(ch?.messages) ? ch.messages : []).filter((m) => m && (m.text || m.author)).map((m) => {
            const col = ['b', 'g', 'r', 'y', 'p'].includes(m.color) ? m.color : 'b';
            const author = String(m.author || 'Member').trim();
            const initials = String(m.initials || author.split(/\s+/).map((w) => w[0]).join('')).slice(0, 2).toUpperCase() || 'GD';
            return {
              author,
              initials,
              color: col,
              tag: String(m.tag || '').trim().toUpperCase().slice(0, 8),
              time: String(m.time || '').trim(),
              text: String(m.text || '').trim(),
              reactions: m.reactions || ''
            };
          })
        }))
      : DC_DEFAULT_CFG.channels;
    return {
      enabled: parsed.enabled !== false,
      server_name: String(parsed.server_name || DC_DEFAULT_CFG.server_name).trim() || DC_DEFAULT_CFG.server_name,
      verified: parsed.verified !== false,
      invite_url: dcSafeUrl(parsed.invite_url),
      cta_label: String(parsed.cta_label || DC_DEFAULT_CFG.cta_label).trim() || DC_DEFAULT_CFG.cta_label,
      channels
    };
  }

  function renderDiscordWin(win, cfg, activeSlug) {
    if (!win) return;
    if (cfg.enabled === false) {
      win.style.setProperty('display', 'none', 'important');
      return;
    }
    win.style.removeProperty('display');
    const channels = cfg.channels.length ? cfg.channels : DC_DEFAULT_CFG.channels;
    const active = channels.find((c) => c.slug === activeSlug) || channels[0];
    const invite = dcSafeUrl(cfg.invite_url);

    const titleEl = win.querySelector('#discord-first-title');
    if (titleEl) titleEl.textContent = cfg.server_name;
    const verEl = win.querySelector('.dc-verified');
    if (verEl) verEl.style.display = cfg.verified === false ? 'none' : '';
    const railIcon = win.querySelector('.dc-rail-icon');
    if (railIcon) { railIcon.href = invite; railIcon.title = cfg.server_name; }
    const joinBtn = win.querySelector('.dc-join-btn');
    if (joinBtn) { joinBtn.href = invite; joinBtn.innerHTML = `${esc(cfg.cta_label)} <span aria-hidden="true">↗</span>`; }
    const comp = win.querySelector('.dc-composer');
    if (comp) comp.href = invite;

    const sideNav = win.querySelector('.dc-channels');
    if (sideNav) {
      sideNav.innerHTML = channels.map((c) => `
        <button type="button" class="dc-ch${c.slug === active.slug ? ' is-active' : ''}" role="tab" aria-selected="${c.slug === active.slug ? 'true' : 'false'}" data-dc-ch="${esc(c.slug)}"><span class="dc-hash">#</span>${esc(c.slug)}</button>`).join('');
    }
    const mobNav = win.querySelector('.dc-mob-tabs');
    if (mobNav) {
      mobNav.innerHTML = channels.map((c) => `
        <button type="button" class="dc-mob-tab${c.slug === active.slug ? ' is-active' : ''}" data-dc-ch="${esc(c.slug)}"># ${esc(c.slug)}</button>`).join('');
    }
    const nameEl = win.querySelector('[data-dc-name]');
    const topicEl = win.querySelector('[data-dc-topic]');
    const phEl = win.querySelector('[data-dc-placeholder]');
    const feedEl = win.querySelector('[data-dc-feed]');
    if (nameEl) nameEl.textContent = active.slug;
    if (topicEl) topicEl.textContent = active.topic || '';
    if (phEl) phEl.textContent = `Join ${cfg.server_name} to chat in #${active.slug}`;
    if (feedEl) {
      feedEl.innerHTML = (active.messages || []).map((m) => {
        const reacts = dcParseReacts(m.reactions);
        const tagCls = m.tag === 'CORE' ? 'is-core' : m.tag === 'APP' ? 'is-app' : '';
        return `
          <div class="dc-msg">
            <span class="dc-av is-${esc(m.color)}" aria-hidden="true">${esc(m.initials)}</span>
            <div class="dc-msg-body">
              <div class="dc-msg-meta"><b class="is-${esc(m.color)}">${esc(m.author)}</b>${m.tag ? `<span class="dc-tag ${tagCls}">${esc(m.tag)}</span>` : ''}${m.time ? `<time>${esc(m.time)}</time>` : ''}</div>
              <p>${dcFormatText(m.text)}</p>
              ${reacts.length ? `<div class="dc-reacts">${reacts.map(([em, n]) => `<span>${esc(em)}${n !== '' ? ` <b>${esc(String(n))}</b>` : ''}</span>`).join('')}</div>` : ''}
            </div>
          </div>`;
      }).join('') || `<p style="color:#949ba4;font-size:13px;margin:6px 0">No preview messages yet.</p>`;
    }

    win.querySelectorAll('[data-dc-ch]').forEach((btn) => {
      btn.addEventListener('click', () => renderDiscordWin(win, cfg, btn.dataset.dcCh));
    });
  }

  let _dcCfgCache = null;
  let _dcFetchDone = false;

  function enhanceHomeDiscord() {
    const win = document.querySelector('[data-dc-win]');
    if (!win) return;
    if (win.dataset.dcReady !== '1') {
      win.dataset.dcReady = '1';
      renderDiscordWin(win, _dcCfgCache || DC_DEFAULT_CFG, (_dcCfgCache || DC_DEFAULT_CFG).channels[0]?.slug);
    }
    if (_dcFetchDone) return;
    const sb = getSb();
    if (!sb) return;
    _dcFetchDone = true;
    sb.from('public_site_settings')
      .select('value')
      .eq('key', 'discord_preview')
      .maybeSingle()
      .then((res) => {
        if (!res || res.error || !res.data || !res.data.value) return;
        _dcCfgCache = dcNormalizeConfig(res.data.value);
        const liveWin = document.querySelector('[data-dc-win]');
        if (liveWin) renderDiscordWin(liveWin, _dcCfgCache, _dcCfgCache.channels[0]?.slug);
      })
      .catch(() => {});
  }

  /* ---------- Init ---------- */
  function init() {
    const route = document.body?.dataset?.route || '';
    updateSavedFab();
    const run = () => {
      const main = document.querySelector('main#app');
      // Wait for app.js to swap out the static skeleton before injecting sections
      if (main && main.querySelector('.sux-skel')) return;
      if (document.querySelector('[data-dc-win]')) enhanceHomeDiscord();
      if (route === 'join') enhanceJoin();
      else if (route === 'perks') enhanceResources();
      else if (route === 'projects') enhanceProjects();
      else if (route === 'blogs') enhanceBlog();
      else if (route === 'events') enhanceEvents();
      else if (route === 'event-detail') enhanceEventDetail();
      else if (route === 'certificates') enhanceCertificates();
      else if (route === 'leaderboard') enhanceLeaderboard();
      else if (route === 'team') enhanceTeam();
    };
    setTimeout(run, 180);
    setTimeout(run, 900);
    setTimeout(run, 2200);
  }

  window.GDGStudentUX = { openSubmissionModal, openSavedDrawer, openReportModal, toggleBookmark };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
