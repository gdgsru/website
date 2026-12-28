/* GDG on Campus SR University — Editable Layered Starter Templates + Event QR Generator
 * Every element is a live editable layer (text, pill, shape, photo mask, QR code).
 * Zero flattened PNG backgrounds — change any color, font, wording, date, or photo directly.
 */
(function () {
  'use strict';

  const CAT_COLORS = {
    cloud: { main: '#1a73e8', soft: '#e8f0fe', badge: '#1a73e8', text: '#ffffff' },
    ai: { main: '#ea4335', soft: '#fce8e6', badge: '#d93025', text: '#ffffff' },
    ml: { main: '#ea4335', soft: '#fce8e6', badge: '#d93025', text: '#ffffff' },
    android: { main: '#188038', soft: '#e6f4ea', badge: '#188038', text: '#ffffff' },
    'open source': { main: '#188038', soft: '#e6f4ea', badge: '#188038', text: '#ffffff' },
    web: { main: '#e37400', soft: '#fef7e0', badge: '#f9ab00', text: '#1e1e1e' },
    mobile: { main: '#e37400', soft: '#fef7e0', badge: '#f9ab00', text: '#1e1e1e' },
    default: { main: '#1a73e8', soft: '#e8f0fe', badge: '#1a73e8', text: '#ffffff' }
  };

  function themeFor(category) {
    const k = String(category || '').toLowerCase();
    for (const key of Object.keys(CAT_COLORS)) {
      if (key !== 'default' && k.includes(key)) return CAT_COLORS[key];
    }
    return CAT_COLORS.default;
  }

  function fmtDateIST(iso) {
    if (!iso) return 'JAN 11, 2027';
    try {
      return new Date(iso).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' }).toUpperCase();
    } catch (_) { return 'DATE TBA'; }
  }

  function fmtTimeIST(iso) {
    if (!iso) return '11:15 AM IST';
    try {
      return new Date(iso).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Asia/Kolkata' }).toUpperCase() + ' IST';
    } catch (_) { return 'TIME TBA'; }
  }

  async function makeQrDataUrl(text, fg = '#1e1e1e', bg = '#ffffff') {
    if (typeof window.QRCode !== 'function') return '';
    try {
      const box = document.createElement('div');
      box.style.cssText = 'position:fixed;left:-9999px;top:-9999px;width:320px;height:320px;opacity:0;pointer-events:none';
      document.body.appendChild(box);
      new window.QRCode(box, {
        text: String(text || 'https://gdgsru.pages.dev'),
        width: 320,
        height: 320,
        colorDark: fg,
        colorLight: bg,
        correctLevel: window.QRCode.CorrectLevel ? window.QRCode.CorrectLevel.M : 0
      });
      await new Promise((r) => setTimeout(r, 40));
      const cv = box.querySelector('canvas');
      let out = '';
      if (cv) {
        // Add crisp quiet zone padding around the QR
        const pad = 24;
        const q = document.createElement('canvas');
        q.width = cv.width + pad * 2;
        q.height = cv.height + pad * 2;
        const g = q.getContext('2d');
        g.fillStyle = bg;
        g.fillRect(0, 0, q.width, q.height);
        g.drawImage(cv, pad, pad);
        out = q.toDataURL('image/png');
      } else {
        const img = box.querySelector('img');
        if (img && img.src && img.src.startsWith('data:')) out = img.src;
      }
      box.remove();
      return out;
    } catch (_) { return ''; }
  }

  const L = (type, props) => Object.assign({
    id: Math.random().toString(36).slice(2, 9),
    type, x: 0, y: 0, w: 100, h: 100, rot: 0, opacity: 1, hidden: false, locked: false, patch: false
  }, type === 'text'
    ? { text: '', font: 'Google Sans', weight: 700, size: 48, color: '#1e1e1e', align: 'left', lh: 1.15, autofit: false, fitMax: 0, ls: 0, upper: false, bg: null, bgPad: 12, bgRad: 999, shadow: false }
    : type === 'image'
      ? { src: '', mask: 'none', radius: 0, flipX: false, flipY: false, shadow: false }
      : { fill: '#4285f4', stroke: null, sw: 0, radius: 0, shadow: false },
  props);

  function accentBar(w, y, h) {
    const seg = w / 4;
    return [
      L('rect', { x: 0, y, w: seg, h, fill: '#4285f4', locked: true }),
      L('rect', { x: seg, y, w: seg, h, fill: '#ea4335', locked: true }),
      L('rect', { x: seg * 2, y, w: seg, h, fill: '#f9ab00', locked: true }),
      L('rect', { x: seg * 3, y, w: seg, h, fill: '#34a853', locked: true })
    ];
  }

  const TEMPLATES = [
    {
      id: 'workshop-square',
      name: 'Workshop Post',
      tag: 'Square · 1080×1080',
      w: 1080, h: 1080, bg: '#f8fafc', accent: '#4285f4',
      build: async (ev) => {
        const th = themeFor(ev?.category);
        const title = ev?.title || 'Open Source Initiative';
        const cat = (ev?.category || 'HANDS-ON WORKSHOP').toUpperCase();
        const date = fmtDateIST(ev?.start_at);
        const time = fmtTimeIST(ev?.start_at);
        const venue = ev?.venue || (ev?.event_mode === 'virtual' ? 'Online · Google Meet' : 'Venue TBA · SR University');
        const qrUrl = await makeQrDataUrl(ev?.slug ? `https://gdgsru.pages.dev/events/register/?slug=${encodeURIComponent(ev.slug)}` : 'https://gdgsru.pages.dev/events/');
        const layers = [
          ...accentBar(1080, 0, 14),
          L('ellipse', { x: 760, y: -180, w: 520, h: 520, fill: th.soft, opacity: 0.9, locked: true }),
          L('ellipse', { x: -160, y: 740, w: 420, h: 420, fill: '#fef7e0', opacity: 0.75, locked: true }),
          L('text', { x: 82, y: 92, w: 560, h: 36, text: 'GDG ON CAMPUS · SR UNIVERSITY', size: 22, weight: 700, font: 'Roboto Mono', color: '#475569', ls: 2 }),
          L('text', { x: 82, y: 170, w: 420, h: 52, text: cat, size: 24, weight: 700, color: th.text, bg: th.badge, bgPad: 16, bgRad: 999, upper: true, ls: 1.5, autofit: false }),
          L('text', { x: 82, y: 270, w: 916, h: 260, text: title, size: 84, weight: 700, color: '#111827', lh: 1.06 }),
          L('rect', { x: 82, y: 630, w: 916, h: 205, fill: '#ffffff', stroke: '#e2e8f0', sw: 2, radius: 28, shadow: true }),
          L('text', { x: 122, y: 668, w: 520, h: 34, text: 'DATE & TIME', size: 18, weight: 700, font: 'Roboto Mono', color: th.main, ls: 2 }),
          L('text', { x: 122, y: 708, w: 540, h: 46, text: `${date}  ·  ${time}`, size: 30, weight: 700, color: '#111827' }),
          L('text', { x: 122, y: 766, w: 540, h: 40, text: venue, size: 26, weight: 500, color: '#475569' }),
          L('text', { x: 82, y: 938, w: 620, h: 44, text: 'Free · Open to all SRU students   #GDGOnCampus', size: 24, weight: 600, color: '#334155' }),
          L('text', { x: 82, y: 988, w: 520, h: 32, text: 'gdgsru.pages.dev/events', size: 21, weight: 500, font: 'Roboto Mono', color: '#64748b' })
        ];
        if (qrUrl) {
          layers.push(
            L('rect', { x: 808, y: 655, w: 156, h: 156, fill: '#ffffff', stroke: '#e2e8f0', sw: 2, radius: 18 }),
            L('image', { x: 818, y: 665, w: 136, h: 136, src: qrUrl }),
            L('text', { x: 808, y: 818, w: 156, h: 24, text: 'SCAN TO RSVP', size: 14, weight: 700, font: 'Roboto Mono', color: '#475569', align: 'center', ls: 1 })
          );
        }
        return { name: `${title} — Square Post`, w: 1080, h: 1080, bg: '#f8fafc', layers };
      }
    },
    {
      id: 'instagram-story',
      name: 'Event Story',
      tag: 'Story · 1080×1920',
      w: 1080, h: 1920, bg: '#111827', accent: '#34a853',
      build: async (ev) => {
        const th = themeFor(ev?.category);
        const title = ev?.title || 'Build with Gemini & Cloud Run';
        const cat = (ev?.category || 'LIVE SESSION').toUpperCase();
        const date = fmtDateIST(ev?.start_at);
        const time = fmtTimeIST(ev?.start_at);
        const venue = ev?.venue || 'Seminar Hall · SR University';
        const qrUrl = await makeQrDataUrl(ev?.slug ? `https://gdgsru.pages.dev/events/register/?slug=${encodeURIComponent(ev.slug)}` : 'https://gdgsru.pages.dev/events/');
        const layers = [
          ...accentBar(1080, 0, 18),
          L('ellipse', { x: 640, y: 120, w: 620, h: 620, fill: th.main, opacity: 0.2, locked: true }),
          L('ellipse', { x: -200, y: 1300, w: 560, h: 560, fill: '#34a853', opacity: 0.16, locked: true }),
          L('text', { x: 88, y: 150, w: 904, h: 42, text: 'GDG ON CAMPUS · SR UNIVERSITY', size: 26, weight: 700, font: 'Roboto Mono', color: '#94a3b8', ls: 3, align: 'center' }),
          L('text', { x: 300, y: 310, w: 480, h: 56, text: cat, size: 26, weight: 700, color: th.text, bg: th.badge, bgPad: 18, bgRad: 999, align: 'center', upper: true, ls: 2 }),
          L('text', { x: 88, y: 460, w: 904, h: 380, text: title, size: 96, weight: 700, color: '#ffffff', align: 'center', lh: 1.06 }),
          L('rect', { x: 108, y: 1020, w: 864, h: 300, fill: '#1f2937', stroke: '#374151', sw: 2, radius: 36, shadow: true }),
          L('text', { x: 148, y: 1072, w: 784, h: 38, text: 'WHEN & WHERE', size: 22, weight: 700, font: 'Roboto Mono', color: '#60a5fa', align: 'center', ls: 3 }),
          L('text', { x: 148, y: 1132, w: 784, h: 58, text: date, size: 42, weight: 700, color: '#ffffff', align: 'center' }),
          L('text', { x: 148, y: 1196, w: 784, h: 44, text: time, size: 32, weight: 500, color: '#d1d5db', align: 'center' }),
          L('text', { x: 148, y: 1252, w: 784, h: 42, text: venue, size: 28, weight: 500, color: '#9ca3af', align: 'center' }),
          L('text', { x: 240, y: 1690, w: 600, h: 64, text: 'REGISTER AT GDGSRU.PAGES.DEV', size: 28, weight: 700, color: '#ffffff', bg: '#1a73e8', bgPad: 20, bgRad: 999, align: 'center', ls: 1 }),
          L('text', { x: 88, y: 1795, w: 904, h: 36, text: '#GDGOnCampus', size: 26, weight: 600, font: 'Roboto Mono', color: '#94a3b8', align: 'center', ls: 2 })
        ];
        if (qrUrl) {
          layers.push(
            L('rect', { x: 420, y: 1380, w: 240, h: 240, fill: '#ffffff', radius: 24 }),
            L('image', { x: 438, y: 1398, w: 204, h: 204, src: qrUrl })
          );
        }
        return { name: `${title} — Story`, w: 1080, h: 1920, bg: '#111827', layers };
      }
    },
    {
      id: 'speaker-spotlight',
      name: 'Speaker Spotlight',
      tag: 'Square · 1080×1080',
      w: 1080, h: 1080, bg: '#ffffff', accent: '#ea4335',
      build: async (ev) => {
        const th = themeFor(ev?.category);
        const talk = ev?.title || 'Shipping Your First Cloud App';
        const speaker = (ev?.speakers || ev?.speaker || 'Speaker Name').split(',')[0].trim();
        const date = fmtDateIST(ev?.start_at);
        return {
          name: `${speaker} — Speaker Spotlight`,
          w: 1080, h: 1080, bg: '#ffffff',
          layers: [
            ...accentBar(1080, 0, 14),
            L('rect', { x: 0, y: 780, w: 1080, h: 300, fill: th.soft, locked: true }),
            L('text', { x: 82, y: 78, w: 620, h: 36, text: 'SPEAKER SPOTLIGHT', size: 22, weight: 700, font: 'Roboto Mono', color: th.main, ls: 3 }),
            L('ellipse', { x: 340, y: 158, w: 400, h: 400, fill: '#e2e8f0', stroke: th.main, sw: 8, shadow: true }),
            L('text', { x: 370, y: 332, w: 340, h: 52, text: 'Insert photo\n(Replace / Circle mask)', size: 24, weight: 600, color: '#64748b', align: 'center', lh: 1.25 }),
            L('text', { x: 90, y: 595, w: 900, h: 74, text: speaker, size: 62, weight: 700, color: '#111827', align: 'center' }),
            L('text', { x: 140, y: 678, w: 800, h: 44, text: 'Role / Organization · GDG on Campus SRU', size: 28, weight: 500, color: '#475569', align: 'center' }),
            L('text', { x: 90, y: 825, w: 900, h: 120, text: `“${talk}”`, size: 42, weight: 700, color: '#111827', align: 'center', lh: 1.15 }),
            L('text', { x: 90, y: 985, w: 900, h: 38, text: `${date}  ·  GDG on Campus SR University  ·  #GDGOnCampus`, size: 22, weight: 600, font: 'Roboto Mono', color: '#475569', align: 'center' })
          ]
        };
      }
    },
    {
      id: 'linkedin-banner',
      name: 'LinkedIn / Web Banner',
      tag: 'Banner · 1584×396',
      w: 1584, h: 396, bg: '#0f172a', accent: '#f9ab00',
      build: async (ev) => {
        const title = ev?.title || 'GDG on Campus SR University';
        const sub = ev?.start_at ? `${fmtDateIST(ev.start_at)} · ${fmtTimeIST(ev.start_at)} · ${ev.venue || 'SR University'}` : 'Learn together. Build boldly. Grow here.  ·  #GDGOnCampus';
        return {
          name: `${title} — Banner`,
          w: 1584, h: 396, bg: '#0f172a',
          layers: [
            ...accentBar(1584, 384, 12),
            L('ellipse', { x: 1230, y: -140, w: 500, h: 500, fill: '#4285f4', opacity: 0.22, locked: true }),
            L('ellipse', { x: 1380, y: 120, w: 360, h: 360, fill: '#34a853', opacity: 0.22, locked: true }),
            L('text', { x: 84, y: 74, w: 720, h: 32, text: 'GOOGLE DEVELOPER GROUPS ON CAMPUS', size: 18, weight: 700, font: 'Roboto Mono', color: '#93c5fd', ls: 3 }),
            L('text', { x: 84, y: 122, w: 1260, h: 112, text: title, size: 70, weight: 700, color: '#ffffff', lh: 1.08 }),
            L('text', { x: 84, y: 248, w: 1120, h: 42, text: sub, size: 28, weight: 500, color: '#cbd5e1' }),
            L('text', { x: 84, y: 312, w: 500, h: 34, text: 'gdgsru.pages.dev', size: 22, weight: 600, font: 'Roboto Mono', color: '#facc15', ls: 1 })
          ]
        };
      }
    },
    {
      id: 'session-reminder',
      name: 'Event Reminder',
      tag: 'Square · 1080×1080',
      w: 1080, h: 1080, bg: '#fef7e0', accent: '#f9ab00',
      build: async (ev) => {
        const title = ev?.title || 'Open Source Initiative';
        const date = fmtDateIST(ev?.start_at);
        const time = fmtTimeIST(ev?.start_at);
        const venue = ev?.venue || 'Venue TBA · SR University';
        return {
          name: `${title} — Reminder`,
          w: 1080, h: 1080, bg: '#fef7e0',
          layers: [
            ...accentBar(1080, 0, 14),
            L('text', { x: 82, y: 112, w: 360, h: 52, text: 'STARTING SOON', size: 24, weight: 700, color: '#ffffff', bg: '#ea4335', bgPad: 16, bgRad: 999, upper: true, ls: 2 }),
            L('text', { x: 82, y: 240, w: 916, h: 280, text: title, size: 88, weight: 700, color: '#1e1e1e', lh: 1.06 }),
            L('rect', { x: 82, y: 600, w: 916, h: 220, fill: '#1e1e1e', radius: 30, shadow: true }),
            L('text', { x: 130, y: 646, w: 820, h: 60, text: `${date}  ·  ${time}`, size: 42, weight: 700, color: '#ffd427' }),
            L('text', { x: 130, y: 726, w: 820, h: 50, text: venue, size: 32, weight: 500, color: '#ffffff' }),
            L('text', { x: 82, y: 928, w: 916, h: 46, text: 'Bring your laptop & QR pass  ·  GDG on Campus SRU', size: 28, weight: 600, color: '#1e1e1e' }),
            L('text', { x: 82, y: 984, w: 620, h: 32, text: 'gdgsru.pages.dev/events   #GDGOnCampus', size: 22, weight: 600, font: 'Roboto Mono', color: '#475569' })
          ]
        };
      }
    },
    {
      id: 'recap-card',
      name: 'Event Recap Card',
      tag: 'Square · 1080×1080',
      w: 1080, h: 1080, bg: '#f0fdf4', accent: '#34a853',
      build: async (ev) => {
        const title = ev?.title || 'Cloud Study Jam Recap';
        const date = fmtDateIST(ev?.start_at);
        return {
          name: `${title} — Recap`,
          w: 1080, h: 1080, bg: '#f0fdf4',
          layers: [
            ...accentBar(1080, 0, 14),
            L('text', { x: 82, y: 76, w: 300, h: 46, text: 'THANK YOU SRU', size: 20, weight: 700, color: '#ffffff', bg: '#188038', bgPad: 14, bgRad: 999, upper: true, ls: 2 }),
            L('rect', { x: 82, y: 158, w: 916, h: 490, fill: '#dcfce7', stroke: '#86efac', sw: 3, radius: 28 }),
            L('text', { x: 180, y: 376, w: 720, h: 64, text: 'Drop your event group photo here\n(Insert image + Rounded mask)', size: 28, weight: 600, color: '#166534', align: 'center', lh: 1.3 }),
            L('text', { x: 82, y: 700, w: 916, h: 140, text: `That’s a wrap on\n${title}!`, size: 58, weight: 700, color: '#14532d', lh: 1.1 }),
            L('text', { x: 82, y: 892, w: 916, h: 44, text: `${date}  ·  Slide deck & photos at gdgsru.pages.dev`, size: 26, weight: 500, color: '#166534' }),
            L('text', { x: 82, y: 966, w: 620, h: 32, text: 'GDG on Campus SR University  ·  #GDGOnCampus', size: 21, weight: 600, font: 'Roboto Mono', color: '#15803d' })
          ]
        };
      }
    }
  ];

  window.GDGEditorTemplates = {
    list: TEMPLATES,
    makeQrDataUrl,
    themeFor
  };
})();
