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

  // 1. Reveal on arrival at destination page
  if (root.classList.contains("curtain-in")) {
    let savedTitle = "";
    try {
      savedTitle = sessionStorage.getItem(KEY) || "";
      sessionStorage.removeItem(KEY);
    } catch(e) {}
    setTitle(savedTitle);

    // Reliable comfortable hold (320ms) then sweep uncover to the right
    const hold = 320;
    setTimeout(() => {
      root.classList.remove("curtain-in");
      curtain.classList.add("is-active", "is-uncovering");
      setTimeout(() => {
        curtain.classList.remove("is-active", "is-uncovering");
      }, 1050);
    }, hold);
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

    setTitle(title);
    try { sessionStorage.setItem(KEY, title); } catch(_) {}

    curtain.classList.remove("is-uncovering");
    curtain.classList.add("is-active", "is-covering");

    // Wait for bands to sweep across in 3D (0.82s + 0.18s = 1.0s); leave at 880ms for buttery seamless transition
    setTimeout(() => {
      location.href = href;
    }, 880);

    setTimeout(() => {
      navigating = false;
      curtain.classList.remove("is-active", "is-covering");
    }, 2500);
  });

  window.addEventListener("pageshow", e => {
    navigating = false;
    if (e.persisted) {
      root.classList.remove("curtain-in");
      curtain.classList.remove("is-active", "is-covering", "is-uncovering");
      try { sessionStorage.removeItem(KEY); } catch(_) {}
    }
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
      if(el.dataset.rv||el.closest(".hero-reference")||el.parentElement.closest(SEL))return; // outermost only
      el.dataset.rv="1";
      const p=el.parentElement,i=seen.get(p)||0;seen.set(p,i+1);
      el.style.setProperty("--d",Math.min(i,6)*70+"ms");
      el.classList.add("rv");io.observe(el);
    });
  };
  let t;
  const later=()=>{clearTimeout(t);t=setTimeout(scan,120)};
  const start=()=>{
    scan();
    const app=document.getElementById("app");
    if(app)new MutationObserver(later).observe(app,{childList:true,subtree:true}); // events/blog load after Supabase answers
  };
  document.readyState==="loading"?addEventListener("DOMContentLoaded",start):start();
}
})();
