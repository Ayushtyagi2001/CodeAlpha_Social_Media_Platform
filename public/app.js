const $=id=>document.getElementById(id);
const state={user:null,feed:[],auth:"login"};

async function api(url,opt={}){
 const r=await fetch(url,{headers:{"Content-Type":"application/json",...(opt.headers||{})},...opt});
 const d=await r.json().catch(()=>({}));
 if(!r.ok)throw new Error(d.error||"Request failed");
 return d;
}
function toast(t){$("toast").textContent=t;$("toast").classList.add("show");setTimeout(()=>$("toast").classList.remove("show"),2200)}
function esc(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#039;"}[c]))}
function ago(date){const sec=Math.max(1,(Date.now()-new Date(date).getTime())/1000);if(sec<60)return `${Math.floor(sec)}s`;if(sec<3600)return `${Math.floor(sec/60)}m`;if(sec<86400)return `${Math.floor(sec/3600)}h`;return `${Math.floor(sec/86400)}d`}

async function loadMe(){
 const d=await api("/api/me");state.user=d.user;renderMe();$("loginBtn").textContent=state.user?state.user.name.split(" ")[0]:"Login";loadFeed();loadPeople();
}
function renderMe(){
 const u=state.user;
 $("myProfile").innerHTML=u?`
 <img src="${u.avatar||"https://i.pravatar.cc/80"}" alt="">
 <h3>${esc(u.name)}</h3><div class="handle">@${esc(u.username)}</div>
 <p class="bio">${esc(u.bio||"Welcome to NOVA.")}</p>
 <div class="stats"><div><b>—</b><span>POSTS</span></div><div><b>—</b><span>FOLLOWERS</span></div></div>`:
 `<h3>Welcome to NOVA</h3><p class="bio">Login to publish posts, like content, comment and follow people.</p>`;
 if(u)$("composerAvatar").src=u.avatar||"https://i.pravatar.cc/80";
}
async function loadFeed(){
 if(!state.user){$("feedList").innerHTML=`<div class="post"><p class="bio">Login to see your community feed.</p></div>`;return}
 state.feed=await api("/api/feed");renderFeed();
}
function renderFeed(){
 $("feedList").innerHTML=state.feed.map(p=>`
 <article class="post">
  <div class="post-head">
   <img src="${p.avatar||"https://i.pravatar.cc/80"}" alt="">
   <div class="post-author"><b>${esc(p.name)}</b><span>@${esc(p.username)} · ${ago(p.created_at)}</span></div>
   ${p.user_id!==state.user.id?`<button class="follow-btn ${p.following?"following":""}" data-follow="${p.user_id}">${p.following?"Following":"Follow"}</button>`:""}
  </div>
  <div class="post-content">${esc(p.content)}</div>
  ${p.image?`<img class="post-image" src="${p.image}" alt="Post image" loading="lazy">`:""}
  <div class="post-actions">
   <button class="${p.liked?"liked":""}" data-like="${p.id}">${p.liked?"♥":"♡"} ${p.like_count}</button>
   <button data-comment="${p.id}">○ ${p.comment_count} comments</button>
   <button data-profile="${p.username}">View profile</button>
  </div>
 </article>`).join("");
 $("feedList").querySelectorAll("[data-like]").forEach(b=>b.onclick=async()=>{await api(`/api/posts/${b.dataset.like}/like`,{method:"POST"});loadFeed()});
 $("feedList").querySelectorAll("[data-follow]").forEach(b=>b.onclick=async()=>{await api(`/api/users/${b.dataset.follow}/follow`,{method:"POST"});loadFeed();loadPeople()});
 $("feedList").querySelectorAll("[data-comment]").forEach(b=>b.onclick=()=>openComments(b.dataset.comment));
 $("feedList").querySelectorAll("[data-profile]").forEach(b=>b.onclick=()=>showProfile(b.dataset.profile));
}
async function loadPeople(){
 const names=["maya","rohan","ayush"].filter(n=>!state.user||n!==state.user.username);
 const people=[];
 for(const n of names){try{people.push(await api(`/api/users/${n}`))}catch{}}
 $("peopleList").innerHTML=people.slice(0,3).map(p=>`
 <div class="person"><img src="${p.avatar}" alt=""><div class="person-info"><b>${esc(p.name)}</b><span>@${esc(p.username)}</span></div>
 <button data-person-follow="${p.id}">${p.isFollowing?"Following":"Follow"}</button></div>`).join("");
 $("peopleList").querySelectorAll("[data-person-follow]").forEach(b=>b.onclick=async()=>{if(!state.user)return openAuth();await api(`/api/users/${b.dataset.personFollow}/follow`,{method:"POST"});loadFeed();loadPeople()});
}
function setAuth(mode){
 state.auth=mode;const reg=mode==="register";
 $("authTitle").textContent=reg?"Create your account.":"Welcome back.";
 $("nameWrap").classList.toggle("hidden",!reg);$("usernameWrap").classList.toggle("hidden",!reg);
 $("authEmail").placeholder=reg?"Email":"Email or username";$("authSubmit").textContent=reg?"Create account":"Login";
 $("switchAuth").textContent=reg?"Already have an account? Login":"New here? Create an account";$("authMsg").textContent="";
}
function openAuth(){setAuth("login");$("authModal").classList.add("open")}
$("loginBtn").onclick=()=>state.user?api("/api/logout",{method:"POST"}).then(()=>{state.user=null;loadMe();toast("Logged out.")}):openAuth();
$("switchAuth").onclick=()=>setAuth(state.auth==="login"?"register":"login");
$("authForm").onsubmit=async e=>{e.preventDefault();try{
 const body={email:$("authEmail").value,password:$("authPassword").value};
 if(state.auth==="register")Object.assign(body,{name:$("authName").value,username:$("authUsername").value});
 const d=await api(`/api/${state.auth}`,{method:"POST",body:JSON.stringify(body)});state.user=d.user;$("authModal").classList.remove("open");$("authForm").reset();await loadMe();toast(`Welcome, ${state.user.name.split(" ")[0]}!`);
 }catch(err){$("authMsg").textContent=err.message}}
$("postBtn").onclick=async()=>{if(!state.user)return openAuth();try{
 await api("/api/posts",{method:"POST",body:JSON.stringify({content:$("postContent").value,image:$("postImage").value})});
 $("postContent").value="";$("postImage").value="";await loadFeed();toast("Post published.");
 }catch(e){toast(e.message)}};
$("refreshBtn").onclick=loadFeed;
$("themeBtn").onclick=()=>document.body.classList.toggle("dark");

async function openComments(id){
 $("commentPostId").value=id;$("commentsList").innerHTML="<p class='bio'>Loading...</p>";$("commentModal").classList.add("open");
 const rows=await api(`/api/posts/${id}/comments`);
 $("commentsList").innerHTML=rows.length?rows.map(c=>`<div class="comment"><b>${esc(c.name)} <span class="handle">@${esc(c.username)}</span></b><p>${esc(c.content)}</p></div>`).join(""):"<p class='bio'>No comments yet. Start the conversation.</p>";
}
$("commentForm").onsubmit=async e=>{e.preventDefault();try{await api(`/api/posts/${$("commentPostId").value}/comments`,{method:"POST",body:JSON.stringify({content:$("commentText").value})});$("commentText").value="";$("commentModal").classList.remove("open");loadFeed();toast("Comment added.")}catch(e){toast(e.message)}};

async function showProfile(username){
 const u=await api(`/api/users/${username}`),posts=await api(`/api/users/${username}/posts`);
 $("profileContent").innerHTML=`<div class="profile-hero"><img src="${u.avatar}" alt=""><div><span class="eyebrow">PROFILE</span><h2>${esc(u.name)}</h2><p>@${esc(u.username)} · ${u.posts} posts · ${u.followers} followers · ${u.followingCount} following</p><p>${esc(u.bio||"No bio yet.")}</p></div></div>
 <div class="profile-posts">${posts.map(p=>`<article class="post"><div class="post-content">${esc(p.content)}</div>${p.image?`<img class="post-image" src="${p.image}" alt="">`:""}<div class="post-actions"><span>♥ ${p.like_count}</span></div></article>`).join("")||"<div class='empty-state'>No posts yet.</div>"}</div>`;
 $("profileView").scrollIntoView({behavior:"smooth"});
}
$("search").addEventListener("keydown",e=>{if(e.key==="Enter"){const u=$("search").value.trim().replace(/^@/,"").toLowerCase();if(u)showProfile(u).catch(()=>toast("User not found."))}});
document.querySelectorAll("[data-close]").forEach(b=>b.onclick=()=>$(b.dataset.close).classList.remove("open"));
document.querySelectorAll(".modal").forEach(m=>m.onclick=e=>{if(e.target===m)m.classList.remove("open")});
document.querySelector(".side-nav a[href='#profileView']").onclick=e=>{e.preventDefault();if(state.user)showProfile(state.user.username);else openAuth()};

loadMe().catch(()=>toast("Start the server with npm start."));
