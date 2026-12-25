/* Public API routing only. No credentials here. */
(function(){
  'use strict';
  // Same-origin by default (also works in Vercel preview).
  // Only if the live website is on GitHub Pages with API elsewhere, replace
  // the empty string with the verified PUBLIC Vercel production origin.
  const PRODUCTION_API_ORIGIN = '';
  const liveHosts = ['pmpathshala.com','www.pmpathshala.com','bhaweshrastogi-oss.github.io'];
  const base = liveHosts.includes(window.location.hostname) ? PRODUCTION_API_ORIGIN.replace(/\/$/,'') : '';
  const url = (path) => base + path;
  async function submit(path,payload) {
    const response = await fetch(url(path),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),credentials:'same-origin',cache:'no-store',signal:AbortSignal.timeout(20000)});
    let data;try{data=await response.json();}catch{throw Error('Submission could not be verified.');}
    if(!response.ok || data.ok!==true) throw Error(data.message||'Submission could not be verified.');
    return data;
  }
  window.PMPFormApi=Object.freeze({url,submit});
})();
