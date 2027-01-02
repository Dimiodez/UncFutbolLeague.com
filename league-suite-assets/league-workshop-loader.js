const status=document.querySelector('[data-workspace-loading]');
try{if(location.pathname.replace(/\/$/,'')==='/league-suite/practice')await import('./league-creation-practice.js?v=season3-readiness');else await import('./league-workshop.js?v=league-background-checks');document.body.classList.remove('workspace-loading');status?.remove();}
catch{if(status){status.setAttribute('role','alert');status.innerHTML='League Suite could not be loaded. Your stored drafts have not been cleared. <a href="">Reload workspace</a> · <a href="/league">Return to League</a>';}}
