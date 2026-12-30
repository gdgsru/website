(()=>{
const root=document.documentElement;
const still=matchMedia("(prefers-reduced-motion:reduce)").matches;

/* ---------- 3D Glassmorphic Curtain Transition (Inspired by CCD Kochi) ---------- */
const KEY="gdg-curtain";

function initCurtain() {
  const curtain = document.getElementById("curtain");
  if (!curtain || still) return;

  const titleEls = curtain.querySelectorAll(".curtain__title");
  const setTitle = text => {
    const t = String(text || "GDG SRU");
    titleEls.forEach(el => {
      el.textContent = t;
      const dot = document.createElement("span");
      dot.className = "curtain__dot";
      dot.textContent = ".";
      el.appendChild(dot);
    });
  };

  // Detect explicit browser reload so a stale curtain never replays on F5
  let isReloadNav = false;
  try {
    const navEntry = performance.getEntriesByType?.("navigation")?.[0];
    isReloadNav = navEntry ? navEntry.type === "reload" : (performance.navigation?.type === 1);
  } catch(e) {}

  // 1. Reveal on arrival at destination page
  if (root.classList.contains("curtain-in")) {
    let savedTitle = "";
    try {
      savedTitle = sessionStorage.getItem(KEY) || "";
      sessionStorage.removeItem(KEY);
    } catch(e) {}
    if (isReloadNav) {
      root.classList.remove("curtain-in");
      curtain.classList.remove("is-active", "is-covering", "is-uncovering");
    } else {
      setTitle(savedTitle);
      // Brief hold so destination paints smoothly, then sweep uncover matching CSS (420ms + 3×30ms + buffer)
      requestAnimationFrame(() => {
        setTimeout(() => {
          root.classList.remove("curtain-in");
          curtain.classList.add("is-active", "is-uncovering");
          setTimeout(() => {
            curtain.classList.remove("is-active", "is-uncovering");
          }, 580);
        }, 60);
      });
    }
  }

  // 2. Multi-page link navigation interceptor
  const NAMES = {
    "/": "The Community",
    "/events/": "Events",
    "/team/": "The Team",
    "/blog/": "Stories",
    "/join/": "Join GDG",
    "/certificates/": "Certificates",
    "/leaderboard/": "Leaderboard",
    "/resources/": "Resources",
    "/members/": "Members",
    "/profile.html": "Profile",
    "/verify/": "Verify",
    "/privacy/": "Privacy"
  };

  function titleFor(u, a) {
    const p = u.pathname.replace(/index\.html$/, "");
    if (NAMES[p]) return NAMES[p];
    if (a && a.dataset.title) return a.dataset.title;
    const t = (a ? a.textContent : "").replace(/\s+/g, " ").trim();
    return t && t.length < 24 ? t : "GDG SRU";
  }

  function internal(a) {
    if (!a || !a.href || (a.target && a.target !== "_self") || a.hasAttribute("download")) return false;
    const u = new URL(a.href, location.href);
    if (u.origin !== location.origin) return false;
    if (/mission-control|admin/.test(u.pathname)) return false;
    if (u.pathname === location.pathname && u.search === location.search) return false;
    return true;
  }

  // Prefetch internal HTML pages on hover/focus so destination loads instantly behind the curtain
  const prefetched = new Set();
  function prefetchUrl(href) {
    if (!href || prefetched.has(href)) return;
    prefetched.add(href);
    try {
      const link = document.createElement("link");
      link.rel = "prefetch";
      link.as = "document";
      link.href = href;
      document.head.appendChild(link);
    } catch(_) {}
  }
  const onHoverPrefetch = e => {
    const a = e.target?.closest?.("a");
    if (internal(a)) prefetchUrl(a.href);
  };
  document.addEventListener("pointerenter", onHoverPrefetch, { capture: true, passive: true });
  document.addEventListener("focusin", onHoverPrefetch, { passive: true });

  let navigating = false;
  document.addEventListener("click", e => {
    if (still || navigating || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target.closest && e.target.closest("a");
    if (!internal(a)) return;

    e.preventDefault();
    navigating = true;
    const href = a.href;
    const u = new URL(href);
    const title = titleFor(u, a);

    prefetchUrl(href);
    setTitle(title);
    try { sessionStorage.setItem(KEY, title); } catch(_) {}

    curtain.classList.remove("is-uncovering");
    curtain.classList.add("is-active", "is-covering");

    // Snappy 3D sweep (0.42s + 3×30ms stagger = 510ms); navigate as band covers screen
    setTimeout(() => {
      location.href = href;
    }, 460);

    setTimeout(() => {
      navigating = false;
      curtain.classList.remove("is-active", "is-covering");
    }, 2000);
  });

  window.addEventListener("pageshow", () => {
    navigating = false;
    root.classList.remove("curtain-in");
    curtain.classList.remove("is-active", "is-covering", "is-uncovering");
    try { sessionStorage.removeItem(KEY); } catch(_) {}
  });
}



initCurtain();

/* ---------- scroll reveal ---------- */
if(!still&&"IntersectionObserver"in window){
  const SEL=[".page-intro",".editorial-collections-head",".blog-home-head",
    ".card",".pk-card",".track-card",".project-tile",".feature-event",".advisor-card",".blog-card",".project-card",
    ".step",".event-card",".resource-card",".stat-card",".faq-item",".community-card",".discord-card",".perk-card",
    ".cert-card",".leader-card",".editorial-card",".event-format-card",".about-feature",".join-card",".path-card",".contact-card"].join(",");
  const io=new IntersectionObserver(es=>{
    for(const en of es){
      if(!en.isIntersecting)continue;
      const el=en.target;io.unobserve(el);
      el.classList.add("in");
      const d=parseInt(el.style.getPropertyValue("--d"))||0;
      setTimeout(()=>el.classList.remove("rv","in"),750+d+200);
    }
  },{threshold:.12,rootMargin:"0px 0px -6% 0px"});
  const scan=()=>{
    const app=document.getElementById("app");
    if(!app||document.body.dataset.route==="team")return;     // team page has its own 3D card motion
    const seen=new Map();
    app.querySelectorAll(SEL).forEach(el=>{
      if(el.dataset.rv||el.closest(".hero-reference")||el.parentElement?.closest(SEL))return; // outermost only
      el.dataset.rv="1";
      const p=el.parentElement,i=seen.get(p)||0;seen.set(p,i+1);
      el.style.setProperty("--d",Math.min(i,6)*60+"ms");
      el.classList.add("rv");io.observe(el);
    });
  };
  let t;
  const later=()=>{clearTimeout(t);t=setTimeout(scan,180)};
  const start=()=>{
    scan();
    const app=document.getElementById("app");
    if(app)new MutationObserver(later).observe(app,{childList:true,subtree:true}); // events/blog load after Supabase answers
  };
  document.readyState==="loading"?addEventListener("DOMContentLoaded",start):start();
}
})();
