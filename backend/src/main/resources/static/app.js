/* Nivas: the same interface connects to Spring Boot or runs as a local demo. */
(() => {
  'use strict';
  const $ = (s, p = document) => p.querySelector(s);
  const $$ = (s, p = document) => [...p.querySelectorAll(s)];
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const icon = (name, cls = '') => `<svg class="icon ${cls}" aria-hidden="true"><use href="#icon-${name}"></use></svg>`;
  const initials = name => String(name || '').split(' ').map(x => x[0]).slice(0, 2).join('').toUpperCase();
  const nice = value => String(value || '').toLowerCase().replaceAll('_', ' ').replace(/\b\w/g, c => c.toUpperCase());
  const labels = {OPEN:'Open',ASSIGNED:'Assigned',IN_PROGRESS:'In progress',AWAITING_CONFIRMATION:'Needs confirmation',RESOLVED:'Resolved'};
  const categories = {PLUMBING:'Plumbing',ELECTRICAL:'Electrical',CLEANING:'Cleaning',CARPENTRY:'Carpentry',OTHER:'Other'};
  const categoryIcons = {PLUMBING:'droplet',ELECTRICAL:'zap',CLEANING:'sparkles',CARPENTRY:'wrench',OTHER:'home'};
  const date = (value, opts = {}) => new Date(value).toLocaleDateString('en-IN', {day:'numeric',month:'short',timeZone:'Asia/Kolkata',...opts});
  const ago = value => { const m = Math.max(0, (Date.now()-new Date(value))/60000); return m<1?'Just now':m<60?`${Math.floor(m)}m ago`:m<1440?`${Math.floor(m/60)}h ago`:`${Math.floor(m/1440)}d ago`; };
  const avatar = (name, i = 0, small = false) => `<span class="avatar ${small?'avatar-sm':''} avatar-color-${Math.abs(Number(i)||0)%5}" aria-label="${esc(name)}">${esc(initials(name))}</span>`;
  const badge = status => `<span class="status-badge" data-status="${esc(status.toLowerCase())}"><span></span>${esc(labels[status]||nice(status))}</span>`;
  const accountStatus = user => user.accountStatus || 'ACTIVE';
  const accountBadge = user => `<span class="account-status" data-account-status="${esc(accountStatus(user).toLowerCase())}"><span></span>${esc(accountStatus(user)==='PENDING'?'Pending approval':nice(accountStatus(user)))}</span>`;
  const state = {mode:'loading', page:'overview', user:null, requests:[], workers:[], users:[], notices:[], filter:'ALL', category:'ALL', search:'', sort:'newest', csrf:null, demo:null, photo:null, modalRequest:null,demoAccounts:false};
  const storageKey = 'nivas-workspace-v1';
  const demoRoleKey = 'nivas-demo-role';
  const daysAgo = (d, h = 0) => new Date(Date.now() - d*86400000 - h*3600000).toISOString();

  function seedDemo() {
    const users = [
      {id:1,name:'Ananya Rao',email:'manager@nivas.demo',role:'MANAGER',room:'Management'},
      {id:2,name:'Aarav Shah',email:'resident@nivas.demo',role:'RESIDENT',room:'B-204'},
      {id:3,name:'Ramesh Kumar',email:'worker@nivas.demo',role:'WORKER',specialty:'Plumbing',room:'Maintenance'},
      {id:4,name:'Imran Ali',email:'imran@nivas.demo',role:'WORKER',specialty:'Electrical',room:'Maintenance'},
      {id:5,name:'Sunita Devi',email:'sunita@nivas.demo',role:'WORKER',specialty:'Cleaning',room:'Maintenance'},
      {id:6,name:'Priya Nair',email:'priya@nivas.demo',role:'RESIDENT',room:'A-102'},
      {id:7,name:'Rohan Mehta',email:'rohan@nivas.demo',role:'RESIDENT',room:'B-301'},
      {id:8,name:'Sneha Patel',email:'sneha@nivas.demo',role:'RESIDENT',room:'A-205'},
      {id:9,name:'Karthik Iyer',email:'karthik@nivas.demo',role:'RESIDENT',room:'B-105'},
      {id:10,name:'Neha Gupta',email:'neha@nivas.demo',role:'RESIDENT',room:'A-304'},
      {id:11,name:'Vikram Singh',email:'vikram@nivas.demo',role:'WORKER',specialty:'Carpentry',room:'Maintenance'}
    ];
    const raw = [
      ['Kitchen tap keeps dripping','The kitchen tap has been dripping since yesterday. Please check the washer and water pressure.','PLUMBING','HIGH','OPEN',2,null,0,2],
      ['Flickering light in the corridor','The tube light outside room A-102 flickers continuously in the evening.','ELECTRICAL','MEDIUM','IN_PROGRESS',6,4,0,4],
      ['Water seepage in bathroom','Water is collecting near the bathroom wall after every shower.','PLUMBING','HIGH','ASSIGNED',7,3,0,7],
      ['Common area needs cleaning','Please arrange a thorough clean of the second-floor common area.','CLEANING','LOW','OPEN',8,null,1,0],
      ['Bedroom cupboard hinge is loose','The top hinge on the left cupboard door is loose and the door does not close properly.','CARPENTRY','MEDIUM','AWAITING_CONFIRMATION',2,11,1,2],
      ['Balcony drain is blocked','Rainwater is not draining from the balcony.','PLUMBING','HIGH','IN_PROGRESS',9,3,1,5],
      ['Replace study-room light bulb','The light over the shared study table has stopped working.','ELECTRICAL','LOW','RESOLVED',10,4,2,1],
      ['Door lock needs adjustment','The main room door is difficult to lock from outside.','CARPENTRY','MEDIUM','RESOLVED',6,11,2,5],
      ['Staircase handrail is loose','The handrail between the first and second floors moves when held.','OTHER','HIGH','OPEN',2,null,3,0],
      ['Clean overhead water tank area','Leaves and dust have collected around the rooftop water tank.','CLEANING','MEDIUM','RESOLVED',7,5,4,0],
      ['Bathroom exhaust fan is noisy','The exhaust fan makes a rattling sound when switched on.','ELECTRICAL','LOW','RESOLVED',8,4,5,0],
      ['Fix washing-machine inlet pipe','The pipe connection leaks whenever the washing machine fills.','PLUMBING','MEDIUM','RESOLVED',2,3,6,0]
    ];
    const requests = raw.map((r,i) => {
      const resident = users.find(u=>u.id===r[5]), worker=users.find(u=>u.id===r[6]);
      const createdAt=daysAgo(r[7],r[8]);
      const history=[{id:1,actorName:resident.name,action:'CREATED',message:'Submitted this maintenance request.',createdAt}];
      if(worker) history.push({id:2,actorName:users[0].name,action:'ASSIGN',message:`Assigned to ${worker.name}.`,createdAt:new Date(new Date(createdAt).getTime()+1800000).toISOString()});
      if(['IN_PROGRESS','AWAITING_CONFIRMATION','RESOLVED'].includes(r[4])) history.push({id:3,actorName:worker.name,action:'START',message:'Started working on this request.',createdAt:new Date(new Date(createdAt).getTime()+3600000).toISOString()});
      if(['AWAITING_CONFIRMATION','RESOLVED'].includes(r[4])) history.push({id:4,actorName:worker.name,action:'COMPLETE',message:'Work completed. Waiting for the resident to confirm.',createdAt:new Date(new Date(createdAt).getTime()+5400000).toISOString()});
      if(r[4]==='RESOLVED') history.push({id:5,actorName:resident.name,action:'CONFIRM',message:'Confirmed the issue is resolved. Thank you!',createdAt:new Date(new Date(createdAt).getTime()+7200000).toISOString()});
      return {id:1042-i,title:r[0],description:r[1],category:r[2],priority:r[3],status:r[4],residentId:resident.id,residentName:resident.name,location:resident.room,assigneeId:worker?.id||null,assigneeName:worker?.name||null,createdAt,updatedAt:history.at(-1).createdAt,history,photo:null};
    });
    return {users,requests,notices:[
      {id:1,title:'Water tank cleaning this Sunday',body:'The water supply will be paused from 10 AM to 12 PM this Sunday for scheduled tank cleaning. Please store water in advance.',date:daysAgo(0,3),tag:'Maintenance',author:'Ananya Rao'},
      {id:2,title:'A small reminder for a greener home',body:'Please separate wet and dry waste before leaving it at the collection point. A little effort makes a big difference.',date:daysAgo(1),tag:'Community',author:'Ananya Rao'},
      {id:3,title:'Your feedback makes us better',body:'When a maintenance request is complete, please confirm the resolution in Nivas. You can reopen it if the issue persists.',date:daysAgo(3),tag:'Announcement',author:'Ananya Rao'}
    ]};
  }

  function saveDemo() {
    try {localStorage.setItem(storageKey,JSON.stringify(state.demo));}
    catch {throw new Error('Your browser storage is full. Try a smaller photo or export your records.');}
  }
  function visibleRequests() {
    if(state.mode!=='demo')return state.requests;
    return state.requests.filter(r=>state.user.role==='MANAGER'||(state.user.role==='RESIDENT'?r.residentId===state.user.id:r.assigneeId===state.user.id));
  }
  function loadDemoRole(role) {
    state.user=state.demo.users.find(u=>u.role===role&&accountStatus(u)==='ACTIVE')||state.demo.users.find(u=>accountStatus(u)==='ACTIVE');
    state.requests=state.demo.requests;state.workers=state.demo.users.filter(u=>u.role==='WORKER');state.users=state.demo.users;state.notices=state.demo.notices;
    localStorage.setItem(demoRoleKey,state.user.role);
  }
  async function api(path, options={}) {
    const method=options.method||'GET';
    const headers={...(options.headers||{})};
    if(method!=='GET') {
      if(!state.csrf) state.csrf=await (await fetch('/api/csrf',{credentials:'same-origin'})).json();
      headers[state.csrf.headerName]=state.csrf.token;
      if(options.body && !(options.body instanceof URLSearchParams))headers['Content-Type']='application/json';
    }
    const response=await fetch(`/api${path}`,{credentials:'same-origin',...options,headers});
    if(!response.ok){let error;try{error=await response.json();}catch{}if(response.status===401&&!['/auth/login','/auth/register'].includes(path))showLogin();throw new Error(error?.message||error?.error||`Request failed (${response.status}).`);}
    const body=await response.text();return body?JSON.parse(body):null;
  }
  async function refresh() {
    if(state.mode==='demo') {loadDemoRole(state.user.role);return;}
    const [requests,workers,notices,users]=await Promise.all([api('/requests'),api('/workers'),api('/notices'),state.user.role==='MANAGER'?api('/users'):Promise.resolve([])]);
    Object.assign(state,{requests,workers,notices,users});
  }
  function syncChrome() {
    $('.main-nav').hidden=false;
    $('#global-search').disabled=false;$('#notification-toggle').disabled=false;
    $$('.nav-item').forEach(el=>{const active=el.dataset.page===state.page;el.classList.toggle('active',active);active?el.setAttribute('aria-current','page'):el.removeAttribute('aria-current');});
    $$('[data-page="residents"]').forEach(el=>el.hidden=state.user.role!=='MANAGER');
    const role=$('#role-select');if(role){role.hidden=state.mode!=='demo';role.closest('.role-switcher').hidden=state.mode!=='demo';role.value=state.user.role;}
    const label=$('#workspace-label');if(label){label.textContent=state.mode==='demo'?'Interactive demo':'Connected workspace';label.title=state.mode==='demo'?'Sample data is stored only in this browser. Switch roles to try the workflow.':'Connected to the Java Spring Boot backend.';}
    const profile=$('#sidebar-user');if(profile)profile.innerHTML=`${avatar(state.user.name,state.user.id)}<div><strong>${esc(state.user.name)}</strong><small>${nice(state.user.role)}</small></div>${state.mode==='api'?`<button class="btn-icon" data-action="logout" title="Sign out" aria-label="Sign out">${icon('logout')}</button>`:''}`;
    const count=$('#request-nav-count');if(count)count.textContent=visibleRequests().filter(r=>r.status!=='RESOLVED').length;
    const breadcrumb=$('#breadcrumb-current');if(breadcrumb)breadcrumb.textContent=({overview:'Overview',requests:'Requests',residents:'Residents',team:'Maintenance team',notices:'Notice board'})[state.page];
  }
  function toast(message,type='success') {
    const el=document.createElement('div');el.className='toast';el.dataset.type=type;el.setAttribute('role',type==='error'?'alert':'status');el.innerHTML=`${icon(type==='error'?'alert':'check')}<span>${esc(message)}</span>`;$('#toast-container').append(el);setTimeout(()=>el.remove(),4800);
  }
  function go(page) {
    if(!state.user){showLogin();return;}
    if(page==='residents'&&state.user.role!=='MANAGER')page='overview';
    state.page=page;state.filter='ALL';state.category='ALL';state.search='';$('#global-search').value='';
    history.replaceState(null,'',`#${page}`);$('#sidebar').classList.remove('is-open');$('#mobile-menu-toggle').setAttribute('aria-expanded','false');render();window.scrollTo({top:0,behavior:'smooth'});
  }
  function heading(title,subtitle,actions='') {return `<div class="page-heading"><div><div class="eyebrow">GREENWOOD RESIDENCY <span> / </span> BENGALURU</div><h1>${title}</h1><p>${subtitle}</p></div><div class="heading-actions">${actions}</div></div>`;}
  function newButton() {return state.user.role==='WORKER'?'':`<button class="btn btn-primary" data-action="new-request">${icon('plus')} New request</button>`;}
  function filteredRequests() {
    let list=visibleRequests().filter(r=>{
      const statusMatch=state.filter==='ALL'||(state.filter==='ATTENTION'?['OPEN','AWAITING_CONFIRMATION'].includes(r.status):state.filter==='ACTIVE'?['ASSIGNED','IN_PROGRESS'].includes(r.status):r.status===state.filter);
      return statusMatch&&(state.category==='ALL'||r.category===state.category)&&`${r.title} ${r.id} ${r.description} ${r.location} ${r.residentName} ${r.assigneeName||''}`.toLowerCase().includes(state.search.toLowerCase());
    });
    const priority={HIGH:0,MEDIUM:1,LOW:2};
    return list.sort((a,b)=>state.sort==='oldest'?new Date(a.createdAt)-new Date(b.createdAt):state.sort==='priority'?priority[a.priority]-priority[b.priority]:new Date(b.createdAt)-new Date(a.createdAt));
  }
  function requestRow(r) {return `<button class="request-row" data-request-id="${r.id}" aria-label="Open request ${r.id}: ${esc(r.title)}"><span class="request-category-icon" data-category="${r.category.toLowerCase()}">${icon(categoryIcons[r.category]||'home')}</span><div class="request-content"><span class="request-title">${esc(r.title)}</span><span class="request-meta"><span>#NV-${r.id}</span><span class="meta-dot">·</span><span>${esc(r.location)}</span><span class="meta-dot">·</span><span>${esc(categories[r.category])}</span></span></div><div class="request-right">${badge(r.status)}<span class="request-time">${ago(r.createdAt)}</span></div><span class="request-assignee" title="${esc(r.assigneeName||'Not assigned')}">${r.assigneeName?avatar(r.assigneeName,r.assigneeId,true):`<span class="avatar avatar-sm avatar-unassigned">${icon('users')}</span>`}</span>${icon('chevron-right','row-chevron')}</button>`;}
  function empty(title='No requests here',message='Try another filter, or create a new maintenance request.') {return `<div class="empty-state">${icon('clipboard')}<h3>${title}</h3><p>${message}</p>${state.user.role!=='WORKER'?`<button class="btn btn-secondary btn-sm" data-action="new-request">${icon('plus')} Create a request</button>`:''}</div>`;}
  function tabBar(compact=false) {
    const list=visibleRequests();const tabs=[['ALL','All requests'],['ATTENTION','Needs attention'],['ACTIVE','In progress'],['RESOLVED','Resolved']];
    return `<div class="tabs" role="tablist" aria-label="Request status">${tabs.map(([value,label])=>`<button class="tab ${state.filter===value?'active':''}" role="tab" aria-selected="${state.filter===value}" data-filter="${value}">${label}${value==='ALL'?`<span class="tab-count">${list.length}</span>`:''}</button>`).join('')}</div>`;
  }
  function stats() {
    const list=visibleRequests(),open=list.filter(r=>r.status==='OPEN').length,active=list.filter(r=>['ASSIGNED','IN_PROGRESS'].includes(r.status)).length,resolved=list.filter(r=>r.status==='RESOLVED').length;
    return `<div class="stats-grid">${[
      ['Total requests',list.length,'clipboard','All maintenance requests','ALL','blue'],
      ['Open requests',open,'clock','Ready to be picked up','OPEN','amber'],
      ['In progress',active,'wrench','Assigned and being worked on','ACTIVE','purple'],
      ['Resolved',resolved,'check','Confirmed by residents','RESOLVED','green']
    ].map(([label,value,ico,foot,filter,color])=>`<button class="stat-card" data-stat-filter="${filter}"><div class="stat-top"><span class="stat-label">${label}</span><span class="stat-icon ${color}">${icon(ico)}</span></div><div class="stat-value">${value}<span>${icon('arrow-up-right')}</span></div><div class="stat-footer">${foot}</div></button>`).join('')}</div>`;
  }
  function activityChart() {
    const list=visibleRequests(),days=Array.from({length:7},(_,i)=>{const d=new Date();d.setDate(d.getDate()-(6-i));const dayKey=d.toLocaleDateString('en-CA',{timeZone:'Asia/Kolkata'});return {label:d.toLocaleDateString('en-IN',{weekday:'narrow',timeZone:'Asia/Kolkata'}),full:date(d),count:list.filter(r=>new Date(r.createdAt).toLocaleDateString('en-CA',{timeZone:'Asia/Kolkata'})===dayKey).length};});
    const max=Math.max(...days.map(d=>d.count),1),recent=days.reduce((a,d)=>a+d.count,0),resolved=list.filter(r=>r.status==='RESOLVED').length,rate=list.length?Math.round(resolved/list.length*100):0;
    return `<section class="card"><div class="card-header"><div><h2 class="card-title">A little progress, every day</h2><p class="card-subtitle">Requests in the last 7 days</p></div><span class="subtle-icon">${icon('calendar')}</span></div><div class="card-body"><div class="chart-summary"><strong>${recent}</strong><span>requests raised</span><span class="chart-period">This week</span></div><div class="chart-bars" role="img" aria-label="Daily requests: ${days.map(d=>`${d.full}: ${d.count}`).join(', ')}">${days.map((d,i)=>`<div class="chart-column"><div class="chart-track"><div class="chart-bar ${i===6?'is-today':''}" style="height:${d.count?Math.max(12,d.count/max*100):3}%" title="${d.full}: ${d.count} requests"></div></div><span class="chart-label">${d.label}</span></div>`).join('')}</div><div class="resolution-summary"><div><span>Resolution rate</span><strong>${rate}%</strong></div><div class="progress-bar"><div class="progress-fill" style="width:${rate}%"></div></div><p class="muted">${resolved} of ${list.length} requests resolved</p></div></div></section>`;
  }
  function noticesCard() {return `<section class="card"><div class="card-header"><h2 class="card-title">On the notice board</h2><button class="btn-icon" data-page="notices" aria-label="View all notices">${icon('arrow-up-right')}</button></div><div class="notice-list">${state.notices.slice(0,2).map(n=>`<button class="notice-item" data-notice-id="${n.id}"><span class="notice-tag" data-tag="${esc(n.tag.toLowerCase())}">${esc(n.tag)}</span><h3>${esc(n.title)}</h3><p>${esc(n.body)}</p><span class="notice-date">${date(n.date)}</span></button>`).join('')||'<p class="card-body muted">No announcements yet.</p>'}</div></section>`;}
  function teamCard() {return `<section class="card"><div class="card-header"><div><h2 class="card-title">People who keep things running</h2><p class="card-subtitle">Your maintenance team</p></div><button class="btn btn-ghost btn-sm" data-page="team">View team ${icon('arrow-up-right')}</button></div><div class="team-list">${state.workers.slice(0,4).map(w=>{const count=visibleRequests().filter(r=>r.assigneeId===w.id&&r.status!=='RESOLVED').length;return `<button class="team-row" data-worker-id="${w.id}">${avatar(w.name,w.id)}<div class="team-person"><strong>${esc(w.name)}</strong><span>${esc(w.specialty||'Maintenance')}</span></div><span class="workload">${count} active ${count===1?'request':'requests'}</span>${icon('chevron-right')}</button>`;}).join('')}</div></section>`;}
  function overview() {
    const list=filteredRequests(),first=state.user.name.split(' ')[0],role=state.user.role;
    return `${heading('Overview',`Here’s what’s happening around your home today.`,`${newButton()}`)}<section class="welcome-banner"><div><span class="welcome-kicker">A WELL-CARED-FOR COMMUNITY</span><h2>A little care. A better home.</h2><p>${role==='MANAGER'?`Welcome back, ${esc(first)}. Let’s keep Greenwood running smoothly.`:role==='RESIDENT'?`Welcome home, ${esc(first)}. We’re here to help with the little things.`:`Welcome back, ${esc(first)}. Your next job can make someone’s day.`}</p><span class="welcome-property">${icon('building')} Greenwood Residency <span>·</span> ${role==='RESIDENT'?`Room ${esc(state.user.room)}`:'Bengaluru, Karnataka'}</span></div><div class="welcome-art" aria-hidden="true"><svg viewBox="0 0 300 150" fill="none"><circle cx="227" cy="38" r="22" fill="#d5e9cf"/><path d="M18 140h267M57 140V65l53-36 53 36v75M163 140V43h70v97" stroke="#70a18a" stroke-width="1.6"/><path d="m45 70 65-45 65 45M178 43V31h40v12M83 140V99h40v41M177 59h14v19h-14zM206 59h14v19h-14zM177 93h14v19h-14zM206 93h14v19h-14zM81 66h17v18H81zM122 66h17v18h-17z" stroke="#70a18a" stroke-width="1.6"/><path d="M36 140v-30m0 7c-19 0-20-18-9-23-2-17 21-17 20 0 13 7 7 23-11 23ZM254 140v-23m0 2c-15 0-19-15-9-20-1-13 17-14 18 0 12 5 6 20-9 20Z" fill="#d5e6d9" stroke="#70a18a" stroke-width="1.5"/><path d="M91 140h60M98 145h60" stroke="#70a18a" stroke-width="1.5"/></svg></div></section>${stats()}<div class="dashboard-grid"><div class="main-column"><section class="card"><div class="card-header"><div><h2 class="card-title">Recent requests</h2><p class="card-subtitle">Every request is a step towards a better home.</p></div><button class="btn btn-ghost btn-sm" data-page="requests">View all ${icon('arrow-up-right')}</button></div>${tabBar(true)}<div class="request-list">${list.length?list.slice(0,6).map(requestRow).join(''):empty()}</div>${list.length>6?`<button class="card-bottom-link" data-page="requests">View all ${list.length} requests ${icon('arrow')}</button>`:''}</section>${teamCard()}</div><aside class="side-column">${activityChart()}${noticesCard()}<div class="quiet-note">${icon('leaf')} Thoughtfully maintained. Happily lived in.</div></aside></div>`;
  }
  function requestsPage() {
    const list=filteredRequests();
    return `${heading(state.user.role==='WORKER'?'Your work, all in one place.':'Maintenance requests','From the first report to the final fix. Nothing falls through the cracks.',`<button class="btn btn-secondary" data-action="export">${icon('download')} Export</button>${newButton()}`)}${stats()}<section class="card"><div class="card-header"><h2 class="card-title">${state.user.role==='RESIDENT'?'Your requests':state.user.role==='WORKER'?'Assigned to you':'All requests'} <span class="count-pill">${visibleRequests().length}</span></h2><span class="muted">${list.length} ${list.length===1?'request':'requests'} shown</span></div>${tabBar()}<div class="toolbar"><label class="search-input">${icon('search')}<input id="request-search" placeholder="Search by title, room or request ID…" value="${esc(state.search)}" aria-label="Search requests"></label><select id="category-filter" class="select-input" aria-label="Filter by category"><option value="ALL">All categories</option>${Object.entries(categories).map(([v,l])=>`<option value="${v}" ${state.category===v?'selected':''}>${l}</option>`).join('')}</select><select id="sort-select" class="select-input" aria-label="Sort requests"><option value="newest" ${state.sort==='newest'?'selected':''}>Newest first</option><option value="oldest" ${state.sort==='oldest'?'selected':''}>Oldest first</option><option value="priority" ${state.sort==='priority'?'selected':''}>Priority first</option></select></div><div class="request-list" id="filtered-request-list">${list.length?list.map(requestRow).join(''):empty()}</div><div class="list-footer">Showing ${list.length} ${list.length===1?'request':'requests'} <span>Made for the place you call home.</span></div></section>`;
  }
  function residentsPage() {
    const residents=state.users.filter(u=>u.role==='RESIDENT'&&`${u.name} ${u.room} ${u.email}`.toLowerCase().includes(state.search.toLowerCase()));
    const pending=state.users.filter(u=>u.role==='RESIDENT'&&accountStatus(u)==='PENDING').length;
    return `${heading('The people who make it home.','Welcome residents and review requests to join your community.',`<button class="btn btn-primary" data-action="new-person" data-role="RESIDENT">${icon('plus')} Add resident</button>`)}<section class="approval-summary" aria-label="Resident approval summary"><span class="approval-summary-icon">${icon('users')}</span><div><strong><span id="pending-approval-count">${pending}</span> ${pending===1?'resident is':'residents are'} waiting for approval</strong><p>Check each resident’s name and room before approving access to Greenwood Residency.</p></div></section><section class="card"><div class="card-header"><div><h2 class="card-title">Resident directory <span class="count-pill">${residents.length}</span></h2><p class="card-subtitle">Greenwood Residency · Residents and registration requests</p></div></div><p id="approval-error" class="field-error approval-error" role="alert"></p><div class="table-scroll"><table class="data-table"><thead><tr><th>Resident</th><th>Room</th><th>Email</th><th>Account status</th><th>Actions</th></tr></thead><tbody>${residents.map(r=>`<tr data-resident-id-row="${r.id}"><td><div class="person-cell">${avatar(r.name,r.id)}<strong>${esc(r.name)}</strong></div></td><td><span class="room-chip">${esc(r.room)}</span></td><td>${esc(r.email)}</td><td>${accountBadge(r)}</td><td><div class="resident-actions">${accountStatus(r)==='ACTIVE'?`<button class="btn btn-ghost btn-sm" data-resident-id="${r.id}">View requests ${icon('arrow-up-right')}</button>`:`<button class="btn btn-primary btn-sm" data-approval-user-id="${r.id}" data-approval-decision="APPROVE">${icon('check')} Approve</button>${accountStatus(r)==='PENDING'?`<button class="btn btn-secondary btn-sm approval-reject" data-approval-user-id="${r.id}" data-approval-decision="REJECT">Reject</button>`:''}`}</div></td></tr>`).join('')||'<tr><td colspan="5">No residents match your search.</td></tr>'}</tbody></table></div></section><p class="directory-note">${icon('users')} Residents can register themselves. Only approved accounts can sign in. Residents added by a manager are active immediately.</p>`;
  }
  async function updateApproval(id,decision) {
    if(state.user?.role!=='MANAGER')throw new Error('Only property managers can review resident registrations.');
    const user=state.users.find(u=>u.id===Number(id)&&u.role==='RESIDENT');
    if(!user)throw new Error('Resident registration not found.');
    if(!['APPROVE','REJECT'].includes(decision))throw new Error('Choose a valid approval decision.');
    if(!['PENDING','REJECTED'].includes(accountStatus(user))||(decision==='REJECT'&&accountStatus(user)!=='PENDING'))throw new Error('This registration has already been reviewed. Refresh the directory to see its current status.');
    if(state.mode==='demo'){
      const previous=user.accountStatus;
      user.accountStatus=decision==='APPROVE'?'ACTIVE':'REJECTED';
      try{saveDemo();}catch(error){user.accountStatus=previous;throw error;}
      await refresh();
    }else state.users=await api(`/users/${id}/approval`,{method:'PATCH',body:JSON.stringify({decision})}).then(()=>api('/users'));
    render();
    toast(decision==='APPROVE'?`${user.name} is approved and can now sign in.`:`${user.name}’s registration was rejected.`);
  }
  function teamPage() {
    const workers=state.workers.filter(w=>`${w.name} ${w.specialty}`.toLowerCase().includes(state.search.toLowerCase()));
    return `${heading('Good people. Great care.','Meet the team taking care of your everyday maintenance.',state.user.role==='MANAGER'?`<button class="btn btn-primary" data-action="new-person" data-role="WORKER">${icon('plus')} Add team member</button>`:'')}<div class="team-grid">${workers.map(w=>{const jobs=visibleRequests().filter(r=>r.assigneeId===w.id),active=jobs.filter(r=>r.status!=='RESOLVED').length;return `<section class="card worker-card"><div class="worker-cover"><span class="worker-specialty">${icon('wrench')} ${esc(w.specialty||'Maintenance')}</span></div><div class="worker-profile">${avatar(w.name,w.id)}<h2>${esc(w.name)}</h2><p>${esc(w.specialty||'Maintenance')} specialist</p><div class="worker-metrics"><div><strong>${active}</strong><span>Active requests</span></div><div><strong>${jobs.filter(r=>r.status==='RESOLVED').length}</strong><span>Resolved</span></div></div><button class="btn btn-secondary" data-worker-id="${w.id}">View assigned requests ${icon('arrow-up-right')}</button></div></section>`;}).join('')}</div>${workers.length?'':empty('No team members found','Try searching for another name or specialty.')}`;
  }
  function noticesPage() {
    const notices=state.notices.filter(n=>`${n.title} ${n.body} ${n.tag}`.toLowerCase().includes(state.search.toLowerCase()));
    return `${heading('A more connected community.','The updates, reminders and little things worth knowing.',state.user.role==='MANAGER'?`<button class="btn btn-primary" data-action="new-notice">${icon('plus')} Post a notice</button>`:'')}<div class="notice-board-grid">${notices.map(n=>`<article class="card notice-full"><div class="notice-full-top"><span class="notice-tag" data-tag="${esc(n.tag.toLowerCase())}">${esc(n.tag)}</span><span class="muted">${date(n.date,{year:'numeric'})}</span></div><h2>${esc(n.title)}</h2><p>${esc(n.body)}</p><div class="notice-author">${avatar(n.author,n.id,true)}<span>Posted by <strong>${esc(n.author)}</strong></span></div></article>`).join('')||'<section class="card empty-state"><h3>No notices yet</h3><p>Community updates will appear here.</p></section>'}</div>`;
  }
  function render() {
    if(!state.user)return;
    syncChrome();$('#app').innerHTML=({overview,requests:requestsPage,residents:residentsPage,team:teamPage,notices:noticesPage})[state.page]();
  }

  let returnFocus=null;
  function modal(title,body,footer='',wide=false) {
    if(!$('#modal-root').children.length)returnFocus=document.activeElement;
    $('#modal-root').innerHTML=`<div class="modal-backdrop"><section class="modal ${wide?'modal-wide':''}" role="dialog" aria-modal="true" aria-labelledby="modal-title" tabindex="-1"><div class="modal-header"><div><span class="eyebrow">NIVAS · GREENWOOD RESIDENCY</span><h2 id="modal-title">${title}</h2></div><button class="btn-icon" data-action="close-modal" aria-label="Close dialog">${icon('close')}</button></div><div class="modal-body">${body}</div>${footer?`<div class="modal-footer">${footer}</div>`:''}</section></div>`;document.body.classList.add('modal-open');setTimeout(()=>$('.modal input:not([type=file]), .modal select, .modal textarea, .modal button, .modal')?.focus(),30);
  }
  function closeModal() {$('#modal-root').innerHTML='';document.body.classList.remove('modal-open');state.photo=null;state.modalRequest=null;returnFocus?.focus();}
  function newRequest() {
    state.photo=null;
    modal('Let’s get it fixed.',`<p class="modal-intro">Tell us what needs a little attention. We’ll take it from here.</p><form id="new-request-form"><div class="form-field"><label for="request-title">What needs fixing? <span>*</span></label><input id="request-title" name="title" class="form-input" placeholder="e.g. Kitchen tap keeps dripping" required minlength="5" maxlength="150"></div><div class="form-grid"><div class="form-field"><label for="request-category">Category <span>*</span></label><select id="request-category" name="category" class="form-select" required>${Object.entries(categories).map(([v,l])=>`<option value="${v}">${l}</option>`).join('')}</select></div><div class="form-field"><label for="request-priority">Priority <span>*</span></label><select id="request-priority" name="priority" class="form-select"><option value="LOW">Low · Can wait a little</option><option value="MEDIUM" selected>Medium · Needs attention</option><option value="HIGH">High · Please prioritise</option></select></div></div><div class="form-field"><label for="request-location">Room or location <span>*</span></label><input id="request-location" name="location" class="form-input" placeholder="e.g. B-204, kitchen" value="${esc(state.user.role==='RESIDENT'?state.user.room:'')}" required maxlength="100"></div><div class="form-field"><label for="request-description">A few more details <span>*</span></label><textarea id="request-description" name="description" class="form-textarea" rows="3" placeholder="When did it start? Anything else we should know?" required minlength="10" maxlength="3000"></textarea></div><div class="form-field"><label for="request-photo">Add a photo <span class="optional">(optional)</span></label><label class="upload-zone" for="request-photo">${icon('upload')}<strong>Click to upload a photo</strong><span>JPG, PNG or WebP · Up to 2 MB</span><input id="request-photo" type="file" accept="image/jpeg,image/png,image/webp"></label><div id="photo-preview"></div></div><p class="field-error" id="request-form-error" role="alert"></p></form>`,`<span class="footer-hint">${icon('home')} A better home starts here.</span><button class="btn btn-secondary" data-action="close-modal">Cancel</button><button class="btn btn-primary" type="submit" form="new-request-form">${icon('plus')} Submit request</button>`);
  }
  async function submitRequest(form) {
    const data=Object.fromEntries(new FormData(form));data.photo=state.photo;
    const submit=$('button[form="new-request-form"]');submit.disabled=true;$('#request-form-error').textContent='';
    try{
      if(state.mode==='demo'){
        const now=new Date().toISOString(),r={...data,id:Math.max(1000,...state.demo.requests.map(r=>r.id))+1,status:'OPEN',residentId:state.user.id,residentName:state.user.name,assigneeId:null,assigneeName:null,createdAt:now,updatedAt:now,history:[{id:1,actorName:state.user.name,action:'CREATED',message:'Submitted this maintenance request.',createdAt:now}]};
        state.demo.requests.unshift(r);try{saveDemo();}catch(e){state.demo.requests.shift();throw e;}
      }else await api('/requests',{method:'POST',body:JSON.stringify(data)});
      await refresh();closeModal();render();toast('Request submitted. We’ll take it from here.');
    }catch(error){$('#request-form-error').textContent=error.message;submit.disabled=false;}
  }
  function requestActions(r) {
    const role=state.user.role,owner=r.residentId===state.user.id,assigned=r.assigneeId===state.user.id;
    let out='';
    if(role==='MANAGER'&&['OPEN','ASSIGNED'].includes(r.status))out+=`<div class="assignment-control"><label for="assign-worker">Assign a team member</label><div><select id="assign-worker" class="form-select"><option value="">Choose a team member</option>${state.workers.map(w=>`<option value="${w.id}" ${w.id===r.assigneeId?'selected':''}>${esc(w.name)} · ${esc(w.specialty||'Maintenance')}</option>`).join('')}</select><button class="btn btn-primary" data-request-action="ASSIGN" data-id="${r.id}">Assign</button></div></div>`;
    if(role==='WORKER'&&assigned&&r.status==='ASSIGNED')out+=`<button class="btn btn-primary" data-request-action="START" data-id="${r.id}">${icon('wrench')} Start work</button>`;
    if(role==='WORKER'&&assigned&&r.status==='IN_PROGRESS')out+=`<button class="btn btn-primary" data-request-action="COMPLETE" data-id="${r.id}">${icon('check')} Mark work complete</button>`;
    if(owner&&r.status==='AWAITING_CONFIRMATION')out+=`<p class="confirmation-note">Your maintenance worker has finished. Is everything working as expected?</p><button class="btn btn-primary" data-request-action="CONFIRM" data-id="${r.id}">${icon('check')} Confirm resolution</button> `;
    if(owner&&['AWAITING_CONFIRMATION','RESOLVED'].includes(r.status))out+=`<div class="form-field reopen-control"><label for="reopen-reason">What still needs attention?</label><textarea id="reopen-reason" class="form-textarea" placeholder="Tell the team what needs another look…" rows="2" maxlength="2000"></textarea><button class="btn btn-secondary" data-request-action="REOPEN" data-id="${r.id}">Reopen request</button></div>`;
    return out;
  }
  function openRequest(id) {
    const r=visibleRequests().find(r=>r.id===Number(id));if(!r)return;
    const body=`<div class="detail-topline"><span class="request-reference">#NV-${r.id}</span>${badge(r.status)}<span class="priority-label"><i class="priority-dot" data-priority="${r.priority.toLowerCase()}"></i>${nice(r.priority)} priority</span></div><p class="detail-description">${esc(r.description)}</p>${r.photo?`<img class="request-photo" src="${esc(r.photo)}" alt="Photo attached to maintenance request">`:''}<div class="detail-grid"><div><span class="detail-label">Reported by</span><span class="detail-value">${avatar(r.residentName,r.residentId,true)}${esc(r.residentName)}</span></div><div><span class="detail-label">Location</span><span class="detail-value">${icon('location')}${esc(r.location)}</span></div><div><span class="detail-label">Category</span><span class="detail-value">${icon(categoryIcons[r.category]||'home')}${esc(categories[r.category])}</span></div><div><span class="detail-label">Assigned to</span><span class="detail-value">${r.assigneeName?`${avatar(r.assigneeName,r.assigneeId,true)}${esc(r.assigneeName)}`:'Not assigned yet'}</span></div><div><span class="detail-label">Reported on</span><span class="detail-value">${date(r.createdAt,{year:'numeric'})}</span></div><div><span class="detail-label">Last updated</span><span class="detail-value">${ago(r.updatedAt)}</span></div></div><div class="request-actions">${requestActions(r)}</div><div class="detail-section-heading"><h3>Activity & updates</h3><span>${r.history?.length||0} updates</span></div><div class="timeline">${(r.history||[]).map(e=>`<div class="timeline-item"><span class="timeline-marker">${icon(e.action==='COMMENT'?'message':e.action==='CONFIRM'?'check':'clock')}</span><div><strong>${esc(e.actorName)}</strong><p>${esc(e.message)}</p><time class="timeline-date">${date(e.createdAt)} · ${new Date(e.createdAt).toLocaleTimeString('en-IN',{hour:'numeric',minute:'2-digit',timeZone:'Asia/Kolkata'})}</time></div></div>`).join('')}</div><form class="comment-form" id="comment-form" data-id="${r.id}"><label class="sr-only" for="comment-text">Add an update</label><textarea id="comment-text" class="form-textarea" name="comment" placeholder="Add an update or ask a question…" required maxlength="2000" rows="2"></textarea><button class="btn btn-secondary btn-sm" type="submit">${icon('message')} Add update</button></form>`;
    modal(esc(r.title),body,`<span class="footer-hint">${icon('home')} Every update brings us closer to a fix.</span><button class="btn btn-secondary" data-action="close-modal">Close</button>`,true);state.modalRequest=r.id;
  }
  async function updateRequest(id,action,comment='') {
    const request=visibleRequests().find(r=>r.id===Number(id));if(!request)throw new Error('Request not found.');
    if(action==='REOPEN'&&!comment.trim())throw new Error('Tell us why the issue needs more work.');
    const payload={action,comment};if(action==='ASSIGN'){payload.assigneeId=Number($('#assign-worker')?.value);if(!payload.assigneeId)throw new Error('Choose a team member first.');}
    if(state.mode==='demo'){
      const transitions={ASSIGN:{roles:['MANAGER'],states:['OPEN','ASSIGNED'],next:'ASSIGNED'},START:{roles:['WORKER'],states:['ASSIGNED'],next:'IN_PROGRESS'},COMPLETE:{roles:['WORKER'],states:['IN_PROGRESS'],next:'AWAITING_CONFIRMATION'},CONFIRM:{roles:['RESIDENT','MANAGER'],states:['AWAITING_CONFIRMATION'],next:'RESOLVED'},REOPEN:{roles:['RESIDENT','MANAGER'],states:['AWAITING_CONFIRMATION','RESOLVED'],next:'OPEN'}};
      const t=transitions[action];
      if(t&&(!t.roles.includes(state.user.role)||!t.states.includes(request.status)||(state.user.role==='WORKER'&&request.assigneeId!==state.user.id)||(['CONFIRM','REOPEN'].includes(action)&&request.residentId!==state.user.id)))throw new Error('This action is not available for your role or this request.');
      const before=JSON.parse(JSON.stringify(request)),now=new Date().toISOString();
      if(t)request.status=t.next;
      if(action==='ASSIGN'){const w=state.workers.find(w=>w.id===payload.assigneeId);if(!w)throw new Error('Team member not found.');request.assigneeId=w.id;request.assigneeName=w.name;}
      if(action==='REOPEN'){request.assigneeId=null;request.assigneeName=null;}
      request.updatedAt=now;
      const messages={ASSIGN:`Assigned to ${request.assigneeName}.`,START:'Started working on this request.',COMPLETE:'Work completed. Waiting for the resident to confirm.',CONFIRM:'Confirmed the issue is resolved. Thank you!',REOPEN:'Reopened the request for further attention.'};
      request.history.push({id:request.history.length+1,actorName:state.user.name,action,message:comment||messages[action],createdAt:now});
      try{saveDemo();}catch(error){Object.assign(request,before);throw error;}
    }else await api(`/requests/${id}`,{method:'PATCH',body:JSON.stringify(payload)});
    await refresh();render();openRequest(id);toast(({ASSIGN:'Team member assigned.',START:'Work started. The resident can follow your updates.',COMPLETE:'Work marked complete. Ready for resident confirmation.',CONFIRM:'All fixed! This request is now resolved.',REOPEN:'Request reopened for another look.',COMMENT:'Your update has been added.'})[action]);
  }
  function newNotice() {modal('Something for everyone.',`<p class="modal-intro">Keep your community in the loop.</p><form id="notice-form"><div class="form-field"><label for="notice-title">Notice title</label><input class="form-input" id="notice-title" name="title" required minlength="3" maxlength="150" placeholder="What should everyone know?"></div><div class="form-field"><label for="notice-tag">Category</label><select id="notice-tag" name="tag" class="form-select"><option>Announcement</option><option>Maintenance</option><option>Community</option></select></div><div class="form-field"><label for="notice-body">Message</label><textarea id="notice-body" name="body" class="form-textarea" required minlength="10" maxlength="4000" rows="5" placeholder="Share the details, dates and anything residents need to do."></textarea></div><p id="notice-error" class="field-error" role="alert"></p></form>`,`<button class="btn btn-secondary" data-action="close-modal">Cancel</button><button class="btn btn-primary" type="submit" form="notice-form">Post notice</button>`);}
  function newPerson(role) {
    if(state.user.role!=='MANAGER')return;
    const resident=role==='RESIDENT';
    modal(resident?'A new neighbour. A warm welcome.':'A new pair of helping hands.',`<p class="modal-intro">${state.mode==='demo'?'Add a sample profile to this browser’s workspace.':'Create an account and share the sign-in details directly with this person.'}</p><form id="person-form" data-role="${role}"><div class="form-field"><label for="person-name">Full name</label><input id="person-name" name="name" class="form-input" required maxlength="100" autocomplete="name"></div><div class="form-field"><label for="person-email">Email address</label><input id="person-email" name="email" type="email" class="form-input" required maxlength="255" autocomplete="off"></div><div class="form-field"><label for="person-location">${resident?'Room number':'Specialty'}</label><input id="person-location" name="${resident?'room':'specialty'}" class="form-input" required maxlength="100" placeholder="${resident?'e.g. A-204':'e.g. Plumbing'}"></div>${state.mode==='api'?'<div class="form-field"><label for="person-password">Account password</label><input id="person-password" name="password" type="password" class="form-input" required minlength="12" maxlength="72" autocomplete="new-password"><small class="muted">Use 12–72 characters. Share this directly with the account holder.</small></div>':''}<p class="field-error" id="person-error" role="alert"></p></form>`,`<button class="btn btn-secondary" data-action="close-modal">Cancel</button><button class="btn btn-primary" type="submit" form="person-form">${icon('plus')} ${resident?'Add resident':'Add team member'}</button>`);
  }
  async function submitPerson(form) {
    const data={...Object.fromEntries(new FormData(form)),role:form.dataset.role},button=$('button[form="person-form"]');button.disabled=true;
    try{
      if(state.mode==='demo'){
        if(state.demo.users.some(u=>u.email.toLowerCase()===data.email.trim().toLowerCase()))throw new Error('An account already uses this email.');
        state.demo.users.push({...data,accountStatus:'ACTIVE',id:Math.max(...state.demo.users.map(u=>u.id))+1});try{saveDemo();}catch(error){state.demo.users.pop();throw error;}
      }else await api('/users',{method:'POST',body:JSON.stringify(data)});
      await refresh();closeModal();render();toast(data.role==='RESIDENT'?'Your new resident has been added.':'Your new team member has been added.');
    }catch(error){$('#person-error').textContent=error.message;button.disabled=false;}
  }
  async function submitNotice(form) {
    const data=Object.fromEntries(new FormData(form)),button=$('button[form="notice-form"]');button.disabled=true;
    try{if(state.mode==='demo'){state.demo.notices.unshift({...data,id:Date.now(),date:new Date().toISOString(),author:state.user.name});try{saveDemo();}catch(e){state.demo.notices.shift();throw e;}}else await api('/notices',{method:'POST',body:JSON.stringify(data)});await refresh();closeModal();render();toast('Notice posted. Your community is in the loop.');}catch(e){$('#notice-error').textContent=e.message;button.disabled=false;}
  }
  function exportRequests() {
    const rows=[['Request ID','Title','Category','Priority','Status','Location','Resident','Assigned to','Created at'],...filteredRequests().map(r=>[r.id,r.title,r.category,r.priority,r.status,r.location,r.residentName,r.assigneeName||'',r.createdAt])];
    const safe=v=>{let s=String(v);if(/^[=+\-@\t\r]/.test(s))s="'"+s;return `"${s.replaceAll('"','""')}"`;};
    const blob=new Blob(['\uFEFF'+rows.map(r=>r.map(safe).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8;'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=`nivas-requests-${new Date().toISOString().slice(0,10)}.csv`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);toast('Your request report has been exported.');
  }
  function showNotifications() {
    const panel=$('#notification-panel');if(!panel.hidden){panel.hidden=true;$('#notification-toggle').setAttribute('aria-expanded','false');return;}
    const events=visibleRequests().flatMap(r=>(r.history||[]).map(e=>({...e,requestId:r.id,title:r.title}))).sort((a,b)=>new Date(b.createdAt)-new Date(a.createdAt)).slice(0,5);
    panel.innerHTML=`<div class="notification-heading"><strong>Latest updates</strong><span>${events.length} recent</span></div>${events.map(e=>`<button class="notification-item" data-request-id="${e.requestId}"><span class="notification-dot"></span><div><strong>${esc(e.title)}</strong><p>${esc(e.message)}</p><small>${ago(e.createdAt)}</small></div></button>`).join('')||'<p class="card-body muted">You’re all caught up.</p>'}`;panel.hidden=false;$('#notification-toggle').setAttribute('aria-expanded','true');
  }
  function signedOutWorkspace(view) {
    state.user=null;state.requests=[];state.users=[];state.workers=[];state.notices=[];state.search='';
    $$('#registration-form input[type="password"], #login-form input[type="password"]').forEach(input=>input.value='');
    $('#modal-root').replaceChildren();document.body.classList.remove('modal-open');
    $('#notification-panel').hidden=true;$('#notification-panel').replaceChildren();$('#notification-toggle').disabled=true;$('#notification-toggle').setAttribute('aria-expanded','false');
    $('.main-nav').hidden=true;$('#global-search').value='';$('#global-search').disabled=true;
    $('#role-select').hidden=true;$('#role-select').closest('.role-switcher').hidden=true;
    $('#sidebar-user').innerHTML='<span class="muted">Sign in to your workspace</span>';$('#workspace-label').textContent='Spring Boot workspace';
    $('#request-nav-count').textContent='';$('#breadcrumb-current').textContent=view==='register'?'Resident registration':'Sign in';
  }
  function showLogin({email='',notice=''}={}) {
    signedOutWorkspace('login');
    $('#app').innerHTML=`<div class="login-layout"><section class="card login-card"><span class="login-mark">${icon('building')}</span><span class="eyebrow">WELCOME TO NIVAS</span><h1>A little care.<br>A better home.</h1><p>Sign in to your Greenwood Residency workspace.</p>${notice?`<div id="registration-success" class="auth-notice" role="status">${icon('check-circle')}<p>${esc(notice)}</p></div>`:''}<form id="login-form"><div class="form-field"><label for="login-email">Email address</label><input id="login-email" class="form-input" name="username" type="email" autocomplete="username" required placeholder="you@example.com" value="${esc(email)}"></div><div class="form-field"><label for="login-password">Password</label><input id="login-password" class="form-input" name="password" type="password" autocomplete="current-password" required></div><p class="field-error" id="login-error" role="alert"></p><button class="btn btn-primary login-submit" type="submit">Sign in ${icon('arrow')}</button></form><div class="auth-switch"><span>New to Greenwood Residency?</span><button class="auth-link" data-action="show-register" type="button">Register as a resident ${icon('arrow-up-right')}</button></div>${state.demoAccounts?'<div class="login-demo"><strong>Development accounts</strong><p>manager@nivas.demo · resident@nivas.demo · worker@nivas.demo</p><p>Password: <code>NivasDemo123!</code></p><small>Sample accounts are disabled in the production profile.</small></div>':'<p class="auth-support">Residents can register here. For a manager or maintenance worker account, contact your property manager.</p>'}</section></div>`;
  }
  function showRegistration() {
    if(state.mode!=='api'){toast('Resident registration is available in the connected Spring Boot workspace.','error');return;}
    signedOutWorkspace('register');
    $('#app').innerHTML=`<div class="login-layout registration-layout"><section class="card login-card registration-card"><button type="button" class="auth-back" data-action="show-login">${icon('chevron-left')} Back to sign in</button><span class="login-mark">${icon('building')}</span><span class="eyebrow">MAKE YOURSELF AT HOME</span><h1>Join your community.</h1><p>Create your resident account for Greenwood Residency.</p><div class="registration-guidance">${icon('clock')}<p>Your property manager will review your name and room. You can sign in after your registration is approved.</p></div><form id="registration-form"><div class="form-field"><label for="register-name">Full name</label><input id="register-name" name="name" class="form-input" autocomplete="name" required maxlength="100" placeholder="Your full name"></div><div class="form-grid"><div class="form-field"><label for="register-email">Email address</label><input id="register-email" name="email" class="form-input" type="email" autocomplete="email" required maxlength="255" placeholder="you@example.com"></div><div class="form-field"><label for="register-room">Room number</label><input id="register-room" name="room" class="form-input" required maxlength="100" placeholder="e.g. B-204" autocomplete="off"></div></div><div class="form-field"><label for="register-password">Password</label><input id="register-password" name="password" class="form-input" type="password" autocomplete="new-password" required minlength="12" maxlength="72" aria-describedby="register-password-hint"><small id="register-password-hint">Use 12–72 characters.</small></div><div class="form-field"><label for="register-confirm-password">Confirm password</label><input id="register-confirm-password" name="confirmPassword" class="form-input" type="password" autocomplete="new-password" required minlength="12" maxlength="72"></div><p id="registration-error" class="field-error" role="alert"></p><button class="btn btn-primary login-submit" type="submit">Submit registration ${icon('arrow')}</button></form><p class="auth-support">Registration creates a resident account. Your property manager approves access before you can enter the workspace.</p></section></div>`;
    $('#register-name').focus();
  }
  async function registerResident(form) {
    if(state.mode!=='api')return;
    const button=$('button[type="submit"]',form),errorElement=$('#registration-error');
    errorElement.textContent='';
    const fields=new FormData(form),password=String(fields.get('password')||''),confirmation=String(fields.get('confirmPassword')||'');
    try{
      if(!form.reportValidity())return;
      if(password.length<12||password.length>72)throw new Error('Choose a password with 12–72 characters.');
      if(new TextEncoder().encode(password).length>72)throw new Error('This password is too long to save securely. Please shorten it; emoji and some other characters use more space.');
      if(password!==confirmation){$('#register-confirm-password').focus();throw new Error('Your passwords do not match. Enter the same password in both fields.');}
      const data={name:String(fields.get('name')||'').trim(),email:String(fields.get('email')||'').trim().toLowerCase(),room:String(fields.get('room')||'').trim(),password};
      if(!data.name||!data.room)throw new Error('Enter your full name and room number.');
      button.disabled=true;button.textContent='Submitting registration…';
      await api('/auth/register',{method:'POST',body:JSON.stringify(data)});
      form.reset();
      showLogin({email:data.email,notice:'Registration submitted. Your property manager must approve your account before you can sign in.'});
      $('#login-password').focus();
    }catch(error){
      if(errorElement.isConnected)errorElement.textContent=error.message;
      button.disabled=false;button.innerHTML=`Submit registration ${icon('arrow')}`;
    }
  }
  async function login(form) {
    const btn=$('button[type=submit]',form);btn.disabled=true;
    try{state.csrf=await api('/csrf');await api('/auth/login',{method:'POST',body:new URLSearchParams(new FormData(form))});state.csrf=null;const user=await api('/me');if(accountStatus(user)!=='ACTIVE'){showLogin({email:user.email});throw new Error('This account is not approved for access. Please contact your property manager.');}state.user=user;state.page='overview';state.search='';await refresh();render();toast(`Welcome home, ${state.user.name.split(' ')[0]}.`);}catch(e){const target=$('#login-error');if(target)target.textContent=e.message;btn.disabled=false;}
  }
  async function init() {
    if($('meta[name="nivas-mode"]')?.content==='demo')state.mode='demo';
    else try{
      const response=await fetch('/api/health',{headers:{Accept:'application/json'},signal:AbortSignal.timeout(4000)});
      if(response.ok&&response.headers.get('content-type')?.includes('application/json')){const health=await response.json();if(health.application==='nivas'){state.mode='api';state.demoAccounts=health.demoAccounts===true;}}
      if(state.mode!=='api')throw new Error('The Spring Boot service is unavailable. Start the backend and reload this page.');
    }catch(error){throw new Error('We couldn’t connect to your workspace. Please check the Spring Boot service and try again.');}
    if(state.mode!=='api'){
      state.mode='demo';try{const stored=JSON.parse(localStorage.getItem(storageKey));state.demo=stored?.users?.length&&stored?.requests?stored:seedDemo();}catch{state.demo=seedDemo();}
      let role='MANAGER';try{role=localStorage.getItem(demoRoleKey)||role;}catch{}loadDemoRole(role);
    }else{try{const user=await api('/me');if(accountStatus(user)!=='ACTIVE'){showLogin({email:user.email});return;}state.user=user;await refresh();}catch{showLogin();return;}}
    const requested=location.hash.slice(1);if(['overview','requests','residents','team','notices'].includes(requested))state.page=requested;
    if(state.page==='residents'&&state.user.role!=='MANAGER')state.page='overview';render();
  }
  let searchTimer;
  document.addEventListener('click',async event=>{
    const target=event.target.closest('button,a,[data-action]');
    try{
      if(event.target.classList.contains('modal-backdrop')){closeModal();return;}
      if(!target){if(!event.target.closest('#notification-panel'))$('#notification-panel').hidden=true;return;}
      if(target.dataset.page){go(target.dataset.page);return;}
      if(target.dataset.requestId){$('#notification-panel').hidden=true;openRequest(target.dataset.requestId);return;}
      if(target.dataset.filter){state.filter=target.dataset.filter;render();return;}
      if(target.dataset.statFilter){go('requests');state.filter=target.dataset.statFilter;render();return;}
      if(target.dataset.workerId){const worker=state.workers.find(w=>w.id===Number(target.dataset.workerId));go('requests');state.search=worker?.name||'';$('#global-search').value=state.search;render();return;}
      if(target.dataset.residentId){const resident=state.users.find(u=>u.id===Number(target.dataset.residentId));go('requests');state.search=resident?.name||'';$('#global-search').value=state.search;render();return;}
      if(target.dataset.approvalUserId){
        const controls=$$(`[data-approval-user-id="${target.dataset.approvalUserId}"]`),errorElement=$('#approval-error');
        controls.forEach(button=>button.disabled=true);if(errorElement)errorElement.textContent='';
        try{await updateApproval(target.dataset.approvalUserId,target.dataset.approvalDecision);}catch(error){controls.forEach(button=>button.disabled=false);if(errorElement?.isConnected)errorElement.textContent=error.message;throw error;}return;
      }
      if(target.dataset.noticeId){const n=state.notices.find(n=>n.id===Number(target.dataset.noticeId));modal(esc(n.title),`<span class="notice-tag">${esc(n.tag)}</span><p class="notice-modal-body">${esc(n.body)}</p><p class="muted">Posted by ${esc(n.author)} · ${date(n.date,{year:'numeric'})}</p>`,`<button class="btn btn-secondary" data-action="close-modal">Close</button>`);return;}
      if(target.dataset.requestAction){target.disabled=true;try{await updateRequest(target.dataset.id,target.dataset.requestAction,target.dataset.requestAction==='REOPEN'?($('#reopen-reason')?.value||'').trim():'');}catch(e){target.disabled=false;throw e;}return;}
      switch(target.dataset.action){
        case 'show-register':showRegistration();break;
        case 'show-login':showLogin({email:$('#register-email')?.value.trim()||''});break;
        case 'new-request':newRequest();break;
        case 'close-modal':closeModal();break;
        case 'new-notice':newNotice();break;
        case 'new-person':newPerson(target.dataset.role);break;
        case 'export':exportRequests();break;
        case 'help':modal('A little help, right here.',`<div class="help-content"><h3>Report it. Track it. Confirm it.</h3><p><strong>Residents</strong> can create requests, add photos and updates, and confirm or reopen completed work.</p><p><strong>Managers</strong> can assign team members, follow every request, and post community notices.</p><p><strong>Maintenance workers</strong> can start assigned jobs, share progress, and mark work complete.</p>${state.mode==='demo'?'<div class="demo-explanation"><strong>You’re exploring an interactive demo.</strong><p>Switch your role using the menu at the bottom left. Sample data and your changes stay in this browser. To try the whole workflow, create a request as Resident, assign it as Manager, complete it as Worker, then confirm as Resident.</p><div class="help-download-actions"><button class="btn btn-secondary btn-sm" data-action="reset-demo">Reset sample data</button><a class="btn btn-primary btn-sm" href="nivas-springboot.zip" download>Download Java project</a></div></div>':'<p>Your updates are saved securely in the property’s Spring Boot database.</p>'}</div>`,`<button class="btn btn-primary" data-action="close-modal">Got it</button>`);break;
        case 'reset-demo':state.demo=seedDemo();saveDemo();loadDemoRole(state.user.role);closeModal();render();toast('Demo workspace reset. Ready for a fresh start.');break;
        case 'logout':await api('/auth/logout',{method:'POST'});state.csrf=null;showLogin();break;
      }
      if(target.id==='notification-toggle')showNotifications();
      if(target.id==='mobile-menu-toggle'){$('#sidebar').classList.toggle('is-open');target.setAttribute('aria-expanded',String($('#sidebar').classList.contains('is-open')));}
    }catch(error){toast(error.message,'error');}
  });
  document.addEventListener('submit',async event=>{
    const form=event.target;if(!['new-request-form','notice-form','person-form','login-form','registration-form','comment-form'].includes(form.id))return;event.preventDefault();
    if(form.id==='new-request-form')await submitRequest(form);
    if(form.id==='notice-form')await submitNotice(form);
    if(form.id==='login-form')await login(form);
    if(form.id==='registration-form')await registerResident(form);
    if(form.id==='person-form')await submitPerson(form);
    if(form.id==='comment-form'){const button=$('button',form);button.disabled=true;try{const comment=$('textarea',form).value.trim();if(!comment)throw new Error('Please enter an update.');await updateRequest(form.dataset.id,'COMMENT',comment);}catch(error){toast(error.message,'error');button.disabled=false;}}
  });
  document.addEventListener('change',async event=>{
    const el=event.target;
    if(el.id==='role-select'){try{loadDemoRole(el.value);go('overview');toast(`You’re now exploring as ${nice(el.value).toLowerCase()}.`);}catch(e){toast(e.message,'error');}}
    if(el.id==='category-filter'){state.category=el.value;render();}
    if(el.id==='sort-select'){state.sort=el.value;render();}
    if(el.id==='request-photo'){
      const file=el.files[0];if(!file)return;
      if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>2*1024*1024){el.value='';state.photo=null;toast('Choose a JPG, PNG or WebP image up to 2 MB.','error');return;}
      const reader=new FileReader();reader.onload=()=>{state.photo=reader.result;$('#photo-preview').innerHTML=`<div class="image-preview"><img src="${esc(reader.result)}" alt="Selected request photo"><span>${esc(file.name)}</span></div>`;};reader.readAsDataURL(file);
    }
  });
  document.addEventListener('input',event=>{
    const el=event.target;if(!['global-search','request-search'].includes(el.id)||!state.user)return;
    const cursor=el.selectionStart;clearTimeout(searchTimer);searchTimer=setTimeout(()=>{state.search=el.value;if(state.page==='overview'&&state.search)state.page='requests';render();const next=el.id==='global-search'?$('#global-search'):$('#request-search');next?.focus();next?.setSelectionRange(cursor,cursor);},180);
  });
  document.addEventListener('keydown',event=>{
    if(event.key==='Escape'){if($('#modal-root').children.length)closeModal();$('#notification-panel').hidden=true;$('#notification-toggle').setAttribute('aria-expanded','false');$('#sidebar').classList.remove('is-open');$('#mobile-menu-toggle').setAttribute('aria-expanded','false');}
    if((event.metaKey||event.ctrlKey)&&event.key==='k'){event.preventDefault();$('#global-search').focus();}
    if(event.key==='Tab'&&$('#modal-root').children.length){const elements=$$('button:not([disabled]),input:not([type=file]),select,textarea,a[href]',$('.modal')).filter(x=>!x.hidden),first=elements[0],last=elements.at(-1);if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}}
  });
  init().catch(e=>{$('#app').innerHTML=`<div class="card empty-state"><h2>We couldn’t load your workspace.</h2><p>${esc(e.message)}</p><button class="btn btn-primary" onclick="location.reload()">Try again</button></div>`;});
})();
