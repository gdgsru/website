// Naming rules from the GDG On Campus brand guide ("Brand Messaging").
//   Group name:      "Google Developer Group on Campus [Campus]" or "GDG on Campus [Campus]"
//   Organizer title: "Google Developer Groups on Campus Organizer" or "GDG on Campus Organizer"
//   Social hashtag:  #GDGOnCampus
//   Avoid the bare umbrella term "GDG" (it gets confused with other GDG groups).
(function () {
  const GDG = (window.GDG = window.GDG || {});
  const clean = (s) => String(s || '').replace(/\s+/g, ' ').trim();

  function names(campus) {
    const c = clean(campus) || '[Campus Name]';
    return {
      campus: c,
      full: `Google Developer Group on Campus ${c}`,
      short: `GDG on Campus ${c}`,
      organizerFull: 'Google Developer Groups on Campus Organizer',
      organizerShort: 'GDG on Campus Organizer',
      hashtag: '#GDGOnCampus',
    };
  }

  // Returns [{ start, end, match, message, replacement }] sorted by position.
  function check(text, opts) {
    const o = opts || {};
    const issues = [];
    const src = String(text || '');
    let m;

    // 1. bare "GDG" / "GDGs" (not followed by "on Campus")
    const bare = /\bGDG(s?)\b(?!\s+on\s+campus\b)/gi;
    while ((m = bare.exec(src))) {
      // ignore hashtags such as #GDG (handled separately below)
      if (src[m.index - 1] === '#') continue;
      issues.push({
        start: m.index, end: m.index + m[0].length, match: m[0],
        message: 'Say “GDG on Campus”. The bare term “GDG” is easily confused with other GDG groups.',
        replacement: m[0] + (/^\s+campus\b/i.test(src.slice(m.index + m[0].length)) ? ' on' : ' on Campus'),
      });
    }

    // 2. "Google Developer Group(s)" without "on Campus"
    const full = /\bGoogle Developer Groups?\b(?!\s+on\s+campus\b)/gi;
    while ((m = full.exec(src))) {
      issues.push({
        start: m.index, end: m.index + m[0].length, match: m[0],
        message: 'Add “on Campus”: “Google Developer Group on Campus [Campus Name]”.',
        replacement: m[0] + ' on Campus',
      });
    }

    // 3. bare hashtag #GDG
    const tag = /#GDG\b(?!\w)/gi;
    while ((m = tag.exec(src))) {
      issues.push({
        start: m.index, end: m.index + m[0].length, match: m[0],
        message: 'Use #GDGOnCampus so your posts are not mixed up with GDG group activity.',
        replacement: '#GDGOnCampus',
      });
    }

    // 4. social posts should carry the hashtag
    let missingHashtag = false;
    if (o.social && src.trim() && !/#GDGOnCampus\b/i.test(src)) missingHashtag = true;

    issues.sort((a, b) => a.start - b.start);
    // drop overlaps (keep the earliest)
    const out = [];
    let lastEnd = -1;
    issues.forEach((i) => { if (i.start >= lastEnd) { out.push(i); lastEnd = i.end; } });
    return { issues: out, missingHashtag };
  }

  function applyFixes(text, issues) {
    let out = String(text || '');
    issues.slice().sort((a, b) => b.start - a.start).forEach((i) => {
      out = out.slice(0, i.start) + i.replacement + out.slice(i.end);
    });
    return out;
  }

  GDG.naming = { names, check, applyFixes, clean };
})();
