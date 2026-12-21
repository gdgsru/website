// Public client configuration for the GDG SRU Supabase project.
// Publishable keys are intended for browser use; never place service_role/secret keys here.
window.SUPABASE_URL = "https://isfhqbytrbilceqddnll.supabase.co";
window.SUPABASE_ANON_KEY = "sb_publishable_PcPHXjghyj7QuRkvMkLKCQ_drxZXhyb";

// Optional Auth0 Third-Party Auth configuration for Mission Control (/admin/).
// Fill these public SPA values after creating your Auth0 Application (see docs/AUTH0_SETUP.md).
window.AUTH0_DOMAIN = "";     // e.g. "gdgsru.us.auth0.com"
window.AUTH0_CLIENT_ID = "";  // e.g. "AbCdEfGhIjKlMnOpQrStUvWxYz123456"
window.AUTH0_AUDIENCE = "";   // optional: leave blank to use Auth0 ID token with Supabase Third-Party Auth

// Shared defaults. Read by the public site (config-loader.js) and Mission Control.
// Anything saved in the admin (site_settings) overrides these.
window.GDG_SITE_DEFAULTS = {
  // Leaderboard toggle: set to false to hide Leaderboard from the header & menu; true shows it.
  leaderboardEnabled: true,
  contactEmail: "gdg@sru.edu.in",
  secondaryContactEmail: "gdgoncamps.sru@gmail.com",
  // Each category has a name and an active flag. Only active categories are offered when
  // setting an event's category; an event that already uses an inactive category keeps it.
  eventCategories: [
    { name: "Cloud", active: true }, { name: "AI/ML", active: true }, { name: "Web & Mobile", active: true },
    { name: "Open Source", active: true }, { name: "Other", active: true }
  ],
  // Home page track cards. Editable in Settings (home_tracks); color is b, r, y or g.
  homeTracks: [
    { label: "Cloud", description: "Google Cloud, Skills Boost and deployment.", color: "b" },
    { label: "AI / ML", description: "Gemini, AI Studio and applied ML.", color: "r" },
    { label: "Web / Mobile", description: "Frontend, Android and full stack.", color: "y" },
    { label: "Open Source", description: "Git, GitHub and collaborative development.", color: "g" }
  ],
  normalizeCategories: function (list) {
    const seen = new Set(), out = [];
    (Array.isArray(list) ? list : []).forEach(function (c) {
      const name = String(typeof c === "string" ? c : (c && c.name) || "").trim();
      if (!name || seen.has(name.toLowerCase())) return;
      seen.add(name.toLowerCase());
      out.push({ name: name, active: typeof c === "string" ? true : c.active !== false });
    });
    return out;
  },
  announcementBar: {
    enabled: true,
    badge: "ONGOING",
    text: "Google Cloud Learn with Communities — join the cohort and build real-world cloud skills.",
    button_label: "RSVP ↗",
    button_url: "https://gdg.community.dev/gdg-on-campus-sr-university-warangal-india/",
    announcement_id: 3
  },
  socials: [
    { key: 'gdg', label: 'Google Developer Group SR University', url: 'https://gdg.community.dev/gdg-on-campus-sr-university-warangal-india/', description: 'The official chapter page for community updates and event registration.', icon: '✦', enabled: true, sort_order: 1 },
    { key: 'linkedin', label: 'LinkedIn', url: 'https://www.linkedin.com/company/gdg-sru/home/', description: 'Follow chapter news, achievements, and announcements.', icon: 'in', enabled: true, sort_order: 2 },
    { key: 'discord', label: 'Discord', url: 'https://discord.gg/htSJMNcdZs', description: 'Join conversations, study groups, and project teams.', icon: '◉', enabled: true, sort_order: 3 },
    { key: 'instagram', label: 'Instagram', url: 'https://www.instagram.com/gdg_sru/', description: 'See chapter moments, event photos, and announcements.', icon: '◎', enabled: true, sort_order: 4 },
    { key: 'x', label: 'X', url: 'https://x.com/gdgsru', description: 'Follow quick updates and technology conversations.', icon: '𝕏', enabled: true, sort_order: 5 },
    { key: 'github', label: 'GitHub', url: 'https://github.com/gdgsru', description: 'Explore shared projects and open-source work.', icon: '⌘', enabled: true, sort_order: 6 }
  ],
  // Live public content defaults (used when Supabase tables are empty or unmigrated).
  // These exact records can be synced to Supabase via Mission Control or SQL.
  blogSeries: [
    {
      id: "11111111-1111-1111-1111-111111111101",
      title: "Build in Public",
      slug: "build-in-public",
      color: "b",
      description: "Behind-the-scenes logs of systems, tools, and platforms built by GDG SRU campus members. Code, architecture decisions, and bug-hunting journeys.",
      status: "published",
      sort_order: 1
    },
    {
      id: "11111111-1111-1111-1111-111111111102",
      title: "Cloud & AI Labs",
      slug: "cloud-ai",
      color: "g",
      description: "Step-by-step guides, Google Cloud Study Jam labs, Gemini multimodal prompts, and serverless architectures.",
      status: "published",
      sort_order: 2
    },
    {
      id: "11111111-1111-1111-1111-111111111103",
      title: "Campus Dev Stories & Lessons",
      slug: "campus-stories",
      color: "y",
      description: "Student journeys, hackathon retrospectives, career roadmaps, and lessons picked up while learning in public.",
      status: "published",
      sort_order: 3
    }
  ],
  blogEntries: [
    {
      id: "22222222-2222-2222-2222-222222222201",
      series_id: "11111111-1111-1111-1111-111111111101",
      title: "Architecting GDG SRU: From Zero to Cloudflare & Supabase",
      description: "How we designed the modern platform, real-time leaderboard, and service worker shell.",
      author: "Narayan Bora",
      category: "Architecture",
      external_url: "https://github.com/gdgsru",
      featured: true,
      tag: "Part 01",
      sort_order: 1,
      status: "published"
    },
    {
      id: "22222222-2222-2222-2222-222222222202",
      series_id: "11111111-1111-1111-1111-111111111101",
      title: "Designing the Dynamic Certificate Studio Engine",
      description: "Generating cryptographically signed certificates on-the-fly with HTML5 Canvas and QR validation.",
      author: "Tech Team",
      category: "Design Systems",
      external_url: "https://gdgsru.pages.dev/certificates/",
      featured: false,
      tag: "Part 02",
      sort_order: 2,
      status: "published"
    },
    {
      id: "22222222-2222-2222-2222-222222222203",
      series_id: "11111111-1111-1111-1111-111111111101",
      title: "Offline-First PWA on Campus Wi-Fi",
      description: "Caching core shells and assets so attendees never lose access during workshops.",
      author: "Shivank",
      category: "Web Performance",
      external_url: "https://gdgsru.pages.dev/",
      featured: false,
      tag: "Part 03",
      sort_order: 3,
      status: "published"
    }
  ],
  resources: [
    {
      id: "33333333-3333-3333-3333-333333333301",
      kind: "external",
      title: "Google Cloud Skills Boost",
      description: "Free hands-on labs, Google Cloud training courses, quests, and certification exam prep for students.",
      category: "Cloud",
      resource_type: "link",
      destination_url: "https://www.cloudskillsboost.google/",
      access_type: "free_tier",
      limitations: "Monthly lab credits apply depending on active community campaigns.",
      eligibility: "Open to all students with a Google account.",
      status: "published",
      featured: true,
      sort_order: 1
    },
    {
      id: "33333333-3333-3333-3333-333333333302",
      kind: "external",
      title: "GitHub Student Developer Pack",
      description: "Free access to the best developer tools, cloud credits, and domain names while you are a student.",
      category: "Developer Tools",
      resource_type: "link",
      destination_url: "https://education.github.com/pack",
      access_type: "student_access",
      limitations: "Annual student verification required.",
      eligibility: "Active university email or student ID required.",
      status: "published",
      featured: true,
      sort_order: 2
    },
    {
      id: "33333333-3333-3333-3333-333333333303",
      kind: "external",
      title: "Google AI Studio & Gemini API",
      description: "Prototype multimodal generative AI applications with state-of-the-art Gemini models and generate production code.",
      category: "AI & Machine Learning",
      resource_type: "link",
      destination_url: "https://aistudio.google.com/",
      access_type: "free_tier",
      limitations: "Free tier rate limits apply (up to 15 RPM).",
      eligibility: "Open to everyone.",
      status: "published",
      featured: false,
      sort_order: 3
    },
    {
      id: "33333333-3333-3333-3333-333333333304",
      kind: "gdg",
      title: "GDG on Campus SR University Community Hub",
      description: "Official community chapter portal for RSVPs, upcoming workshops, flagship dev fests, and community updates.",
      category: "Community",
      resource_type: "link",
      destination_url: "https://gdg.community.dev/gdg-on-campus-sr-university-warangal-india/",
      access_type: "free",
      limitations: "None.",
      eligibility: "Open to all SR University students and tech enthusiasts.",
      status: "published",
      featured: true,
      sort_order: 1
    },
    {
      id: "33333333-3333-3333-3333-333333333305",
      kind: "gdg",
      title: "GDG SRU Open Source Repositories",
      description: "Official chapter source code, web projects, workshop demo templates, and certificate engine blueprints.",
      category: "Open Source",
      resource_type: "link",
      destination_url: "https://github.com/gdgsru",
      access_type: "free",
      limitations: "MIT / Apache 2.0 Open Source.",
      eligibility: "Open to all developers.",
      status: "published",
      featured: false,
      sort_order: 2
    }
  ]
};
