(()=>{
const root=document.documentElement;

/* ---------- menu: one controller, capture-phase, no layered wrappers ---------- */
function setMenu(open){
  const mo=document.getElementById("mo");if(!mo)return;
  open=!!open;
  mo.classList.toggle("on",open);
  mo.classList.remove("v29-closing");
  mo.setAttribute("aria-hidden",open?"false":"true");
  mo.setAttribute("role","dialog");mo.setAttribute("aria-modal",open?"true":"false");
  root.classList.toggle("menu-open",open);
  document.body.classList.toggle("menu-open",open);
  document.body.style.overflow=open?"hidden":"";
  const trigBtn = document.querySelector("header#hd .mn");
  if (trigBtn) trigBtn.setAttribute("aria-expanded", open ? "true" : "false");
  if(open){
    mo.querySelectorAll(".menu-links>a").forEach((a,i)=>a.style.setProperty("--i",i));const curPath=(location.pathname.replace(/\/$/,"")||"/").toLowerCase();mo.querySelectorAll(".menu-links>a").forEach((a)=>{const href=((a.getAttribute("href")||"").replace(/\/$/,"")||"/").toLowerCase();if(href===curPath||(href!=="/"&&curPath.startsWith(href))){a.setAttribute("aria-current","page")}});
    const c=mo.querySelector(".menu-close");if(c)setTimeout(()=>c.focus({preventScroll:true}),30);
  }else{
    const t=document.querySelector("header#hd .mn");if(t&&document.activeElement&&mo.contains(document.activeElement))t.focus({preventScroll:true});
  }
}
window.mo=setMenu;
document.addEventListener("click",e=>{
  const t=e.target;if(!t||!t.closest)return;
  const trig=t.closest("header#hd .mn");
  if(trig){e.preventDefault();e.stopImmediatePropagation();const mo=document.getElementById("mo");setMenu(!(mo&&mo.classList.contains("on")));return}
  if(t.closest("#mo .menu-close")){e.preventDefault();e.stopImmediatePropagation();setMenu(0);return}
  if(t.closest("#mo a[href]")){setMenu(0)}   /* let navigation proceed */
},true);
document.addEventListener("keydown",e=>{
  const mo=document.getElementById("mo");
  if(!mo||!mo.classList.contains("on"))return;
  if(e.key==="Escape"){setMenu(0);return}
  if(e.key==="Tab"){
    const focusables=[...mo.querySelectorAll("button, [href], input, select, textarea, [tabindex]:not([tabindex='-1'])")].filter(el=>el.offsetParent!==null||el.offsetWidth>0||el.offsetHeight>0);
    if(!focusables.length)return;
    const first=focusables[0], last=focusables[focusables.length-1];
    if(e.shiftKey){
      if(document.activeElement===first){e.preventDefault();last.focus()}
    }else{
      if(document.activeElement===last){e.preventDefault();first.focus()}
    }
  }
});
/* clicking the empty backdrop also closes */
document.addEventListener("click",e=>{
  const mo=document.getElementById("mo");
  if(mo&&mo.classList.contains("on")&&e.target===mo)setMenu(0);
});
/* never boot with a stuck-open menu (bfcache / back button) */
addEventListener("pageshow",()=>{const mo=document.getElementById("mo");if(mo&&mo.classList.contains("on"))setMenu(0)});

/* ---------- unified reduced-motion preference & menu controls ---------- */
const MOTION_KEY="gdg-motion";
const motionMQ=window.matchMedia?window.matchMedia("(prefers-reduced-motion: reduce)"):null;
function readStoredMotion(){try{const v=localStorage.getItem(MOTION_KEY);return v==="reduced"||v==="full"?v:null}catch(_){return null}}
function isReducedMotion(){const s=readStoredMotion();return s?s==="reduced":!!(motionMQ&&motionMQ.matches)}
function applyMotionPreference(){
  const s=readStoredMotion();
  const reduced=s?s==="reduced":!!(motionMQ&&motionMQ.matches);
  root.dataset.motion=reduced?"reduced":"full";
  const btn=document.getElementById("gdg-motion-toggle");
  if(btn){
    btn.setAttribute("aria-pressed",reduced?"true":"false");
    const lbl=btn.querySelector(".menu-util-lbl");
    if(lbl)lbl.textContent=reduced?"Motion: Reduced":"Reduce motion";
  }
  window.dispatchEvent(new CustomEvent("gdg:motion-change",{detail:{reduced}}));
}
function setMotionPreference(mode){
  try{
    if(mode==="reduced"||mode==="full")localStorage.setItem(MOTION_KEY,mode);
    else localStorage.removeItem(MOTION_KEY);
  }catch(_){}
  applyMotionPreference();
}
function toggleMotionPreference(){
  setMotionPreference(isReducedMotion()?"full":"reduced");
}
window.GDGMotion={isReduced:isReducedMotion,set:setMotionPreference,toggle:toggleMotionPreference};
applyMotionPreference();
if(motionMQ){
  const onMq=()=>applyMotionPreference();
  if(motionMQ.addEventListener)motionMQ.addEventListener("change",onMq);
  else if(motionMQ.addListener)motionMQ.addListener(onMq);
}

function injectSkipLink(){
  if(document.querySelector(".gdg-skip-link"))return;
  const main=document.querySelector("main#app, main");
  if(!main)return;
  if(!main.id)main.id="main-content";
  const a=document.createElement("a");
  a.className="gdg-skip-link";
  a.href="#"+main.id;
  a.textContent="Skip to main content";
  document.body.prepend(a);
}

function injectMenuUtilities(){
  const base=document.querySelector("#mo .menu-base");
  if(!base||base.querySelector(".menu-a11y-controls"))return;
  const wrap=document.createElement("div");
  wrap.className="menu-a11y-controls";
  const searchBtn=document.createElement("button");
  searchBtn.type="button";
  searchBtn.className="menu-util-btn";
  searchBtn.id="gdg-menu-search";
  searchBtn.setAttribute("aria-label","Search events, blogs, and resources");
  searchBtn.innerHTML='<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/></svg><span>Search</span>';
  searchBtn.addEventListener("click",()=>{setMenu(0);setTimeout(()=>{if(window.gdgCommandPalette?.open)window.gdgCommandPalette.open()},40)});
  const motionBtn=document.createElement("button");
  motionBtn.type="button";
  motionBtn.className="menu-util-btn";
  motionBtn.id="gdg-motion-toggle";
  const red=isReducedMotion();
  motionBtn.setAttribute("aria-pressed",red?"true":"false");
  motionBtn.innerHTML=`<span class="menu-util-dot" aria-hidden="true"></span><span class="menu-util-lbl">${red?"Motion: Reduced":"Reduce motion"}</span>`;
  motionBtn.addEventListener("click",toggleMotionPreference);
  wrap.append(searchBtn,motionBtn);
  base.appendChild(wrap);
}

/* ---------- event card: turn the empty state into a ticket ---------- */
function ticket(){
  const f=document.querySelector(".event-feature");
  if(!f||f.dataset.v5)return;
  const main=f.querySelector(".event-feature-main"),acts=main&&main.querySelector(".event-feature-actions");
  if(!main||!acts)return;
  f.dataset.v5="1";
  const stub=document.createElement("span");stub.className="ef-stub";stub.textContent="Admit one";
  main.prepend(stub);
  const grid=document.createElement("div");grid.className="ef-fields";
  grid.innerHTML=[["Date & time","#4285f4"],["Venue","#ea4335"],["Speaker","#fbbc04"],["Registration","#34a853"]]
    .map(([k,c])=>`<div><small><i style="background:${c}"></i>${k}</small><b>Announced soon</b></div>`).join("");
  acts.before(grid);if(window.__gdgFillFeature)window.__gdgFillFeature();
  const side=f.querySelector(".event-feature-side");
  const set=()=>{if(side)f.style.setProperty("--side-h",side.offsetHeight+"px")};
  set();addEventListener("resize",set);
}
const app=document.getElementById("app");
const run=()=>{ticket();injectSkipLink();injectMenuUtilities()};
if(app)new MutationObserver(run).observe(app,{childList:true,subtree:true});
document.addEventListener("DOMContentLoaded",run);run();
})();
