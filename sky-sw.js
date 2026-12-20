// Always fetch current pages. Keep personal data and account requests out of the worker.
const pages=new Set(['/', '/index.html', '/on-my-plate.html', '/health.html', '/nutrition.html', '/job.html', '/everything-in-time.html'])
self.addEventListener('fetch',event=>{
 const request=event.request
 if(request.mode!=='navigate'||request.method!=='GET')return
 const url=new URL(request.url)
 if(url.origin!==self.location.origin||!pages.has(url.pathname))return
 event.respondWith(fetch(request).catch(()=>new Response(
  `<!doctype html><html lang="en"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Sky offline</title>
  <style>body{background:#191919;color:#fff;font:18px system-ui;padding:12vh 8vw}a{color:#d1ff66}</style>
  <h1>Sky is offline</h1><p>Reconnect to open this page.</p><a href="">Try again</a></html>`,
  {headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'},status:503}
 )))
})
