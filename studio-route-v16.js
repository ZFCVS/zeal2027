"use strict";
(()=>{const q=new URLSearchParams(location.search);if(q.get('commit')==='1'){if(q.get('vehicle')==='truck'||q.get('vehicle')==='bus')vehicle=q.get('vehicle');history.replaceState(null,'',location.pathname);try{show('commit');campaign.event('commit_open',{vehicle})}catch(e){console.warn('Commitment route',e)}}
 document.getElementById('cameraStart').onclick=()=>location.href='studio-v16.html?mode=drive&camera=table';
 document.getElementById('demoStart').onclick=()=>location.href='studio-v16.html?mode=drive';
})();
