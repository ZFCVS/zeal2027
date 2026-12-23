"use strict";
(()=>{
 const html=document.documentElement,exp=document.getElementById("experience"),toggle=document.getElementById("immersiveToggle"),more=document.getElementById("immersiveMore"),panel=exp.querySelector(".drive-controls");let requested=false;
 function set(on){html.classList.toggle("immersive-drive",on);toggle.setAttribute("aria-pressed",String(on));toggle.setAttribute("aria-label",on?"Exit immersive full-screen driving":"Immersive full-screen driving");toggle.textContent=on?"✕":"⛶";more.hidden=!on;if(!on){panel.classList.remove("more-open");more.setAttribute("aria-expanded","false");more.textContent="More controls"}requestAnimationFrame(()=>window.dispatchEvent(new Event("resize")))}
 async function exit(){set(false);if(requested&&document.fullscreenElement){try{await document.exitFullscreen()}catch{}}requested=false}
 toggle.onclick=async()=>{if(html.classList.contains("xr-driving"))return;if(html.classList.contains("immersive-drive")){exit();return}set(true);try{if(exp.requestFullscreen){await exp.requestFullscreen();requested=true}}catch{}};
 more.onclick=()=>{const on=panel.classList.toggle("more-open");more.setAttribute("aria-expanded",String(on));more.textContent=on?"Fewer controls":"More controls"};
 document.addEventListener("fullscreenchange",()=>{if(!document.fullscreenElement&&requested){requested=false;set(false)}});
 new MutationObserver(()=>{if(!exp.classList.contains("active")&&html.classList.contains("immersive-drive"))exit()}).observe(exp,{attributes:true,attributeFilter:["class"]});
 // Keep native WebXR's own DOM overlay untouched.
 new MutationObserver(()=>{if(html.classList.contains("xr-driving")&&html.classList.contains("immersive-drive"))exit()}).observe(html,{attributes:true,attributeFilter:["class"]});
 if(new URLSearchParams(location.search).get("reveal")==="1"){
  history.replaceState(null,"",location.pathname);
  // A direct link from Hologram Mode continues the established cinematic journey.
  try{beginReveal()}catch(e){console.warn("Theme reveal could not start",e)}
 }
})();
