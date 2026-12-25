// LunaSol 前端演示版：状态存 localStorage。
// TODO(接入): 阿里云邮箱验证码登录 -> POST /api/auth/email-code, /api/auth/verify
// TODO(接入): 支付宝下单/回调 -> POST /api/orders, /api/pay/alipay/notify（验签后发积分/开通永久会员）
// TODO(接入): 模板/订单数据 -> 数据库（结构见 README）
const $=s=>document.querySelector(s);
const store={get user(){return JSON.parse(localStorage.getItem("ls_user")||"null")},set user(v){localStorage.setItem("ls_user",JSON.stringify(v))},
get templates(){return JSON.parse(localStorage.getItem("ls_templates")||"null")||TEMPLATES},set templates(v){localStorage.setItem("ls_templates",JSON.stringify(v))}};
function toast(m){const t=document.createElement("div");t.className="toast";t.textContent=m;document.body.append(t);setTimeout(()=>t.remove(),2400)}
function esc(s){return String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]))}
function unlocked(t){const u=store.user;return u&&(u.forever||u.unlocked.includes(t.id))}
function authbar(){const u=store.user;$("#authbar").innerHTML=u?`<a href="#/me">${esc(u.email)} · ${u.forever?"永久会员":u.points+" 积分"}</a>`:`<a class="btn" href="#/login">登录</a>`}
function card(t){return `<a class="card" href="#/template/${t.id}"><div class="cover" style="background:linear-gradient(135deg,${t.color},${t.color}99)">${t.icon}</div><div class="b"><h3>${esc(t.title)}</h3><div class="meta"><span>${t.catName} · ${t.tool}</span><span class="price">${unlocked(t)?"已解锁":t.points+" 积分"}</span></div><div class="meta"><span>解锁 ${t.unlocks}</span><span>收藏 ${t.favs}</span></div></div></a>`}
function cats(on){return `<div class="cats"><a class="${on==="all"?"on":""}" href="#/category/all">全部</a>${CATEGORIES.map(c=>`<a class="${on===c[0]?"on":""}" href="#/category/${c[0]}">${c[1]}</a>`).join("")}</div>`}
function home(){const ts=[...store.templates].sort((a,b)=>b.unlocks-a.unlocks);$("#app").innerHTML=`<section class="hero"><h1>设计师的 AI 提示词库</h1><p>主图、详情页、海报、包装……解锁即用，永久订阅 299 元全站畅享</p><div class="search"><input id="q" placeholder="搜索模板，如：主图 / 海报 / 包装"><button class="btn" onclick="location.hash='#/category/all?q='+encodeURIComponent(document.getElementById('q').value)">搜索</button></div></section>${cats("all")}<h2 class="sec">热门模板</h2><div class="grid">${ts.map(card).join("")}</div><h2 class="sec">定价</h2>${pricingHtml()}`}
function pricingHtml(){return `<div class="pricing">${PLANS.map(p=>`<div class="plan ${p.forever?"hot":""}"><h3>${p.name}</h3><div class="amt">¥${p.price}</div><p>${p.forever?"解锁全站全部提示词，含后续新增":"到账 "+p.points+" 积分，单模板 10–50 积分"}</p><button class="btn" onclick="buy('${p.id}')">支付宝购买</button></div>`).join("")}</div>`}
function category(id,q,sort){let ts=store.templates.filter(t=>(id==="all"||t.cat===id)&&(!q||(t.title+t.catName).includes(q)));
 if(sort==="new")ts.sort((a,b)=>b.id-a.id);else if(sort==="price")ts.sort((a,b)=>a.points-b.points);else ts.sort((a,b)=>b.unlocks-a.unlocks);
 $("#app").innerHTML=`<h2 class="sec">${id==="all"?"全部模板":(CATEGORIES.find(c=>c[0]===id)||[])[1]||""}</h2>${cats(id)}<p>排序：<a href="#/category/${id}?sort=hot">热门</a> · <a href="#/category/${id}?sort=new">最新</a> · <a href="#/category/${id}?sort=price">价格</a></p><div class="grid">${ts.map(card).join("")||"<p>暂无模板</p>"}</div>`}
function detail(id){const t=store.templates.find(x=>x.id==id);if(!t)return home();const un=unlocked(t);const u=store.user;
 $("#app").innerHTML=`<div class="detail"><div class="cover" style="background:linear-gradient(135deg,${t.color},${t.color}99)">${t.icon}</div><div><h1>${esc(t.title)}</h1><p class="meta"><span>${t.catName} · 适用 ${t.tool}</span><span>解锁 ${t.unlocks} · 收藏 ${t.favs}</span></p>
 ${un?`<h3>中文提示词</h3><div class="prompt">${esc(t.promptZh)}</div><button class="btn" onclick="copyText('${t.id}','zh')">一键复制</button><h3>英文提示词</h3><div class="prompt">${esc(t.promptEn)}</div><button class="btn ghost" onclick="copyText('${t.id}','en')">复制英文</button><p>参数：${esc(t.params)}</p><p>技巧：${esc(t.tips)}</p>`
 :`<div class="prompt locked">${esc(t.promptZh)}</div><p class="price">${t.points} 积分解锁，永久可见</p><button class="btn" onclick="unlock(${t.id})">${u?"用积分解锁":"登录后解锁"}</button> <a class="btn ghost" href="#/pricing">299 元永久订阅</a>`}
 <p><button class="btn ghost" onclick="fav(${t.id})">收藏</button></p></div></div>`}
function copyText(id,lang){const t=store.templates.find(x=>x.id==id);navigator.clipboard.writeText(lang==="zh"?t.promptZh:t.promptEn);toast("已复制")}
function fav(id){const u=store.user;if(!u)return location.hash="#/login";if(!u.favs.includes(id))u.favs.push(id);store.user=u;toast("已收藏")}
function unlock(id){const u=store.user;if(!u)return location.hash="#/login";const t=store.templates.find(x=>x.id===id);
 if(u.forever||u.unlocked.includes(id))return detail(id);
 if(u.points<t.points){toast("积分不足，先充值");return location.hash="#/pricing"}
 u.points-=t.points;u.unlocked.push(id);store.user=u;authbar();toast("解锁成功");detail(id)}
function buy(pid){const u=store.user;if(!u)return location.hash="#/login";const p=PLANS.find(x=>x.id===pid);
 // TODO(接入): 创建订单并跳转支付宝；此处为演示：模拟支付成功
 if(!confirm(`演示支付：${p.name} ¥${p.price}（支付宝接口待接入，确认模拟支付成功？）`))return;
 if(p.forever)u.forever=true;else u.points+=p.points;
 u.orders.unshift({id:"LS"+Date.now(),name:p.name,price:p.price,time:new Date().toLocaleString()});store.user=u;authbar();toast("支付成功");location.hash="#/me"}
function login(){$("#app").innerHTML=`<form class="box" onsubmit="return doLogin(event)"><h2>邮箱登录</h2><p style="color:#888">阿里云邮箱验证码登录（接口待接入，演示版任意验证码）</p><input id="email" type="email" required placeholder="邮箱"><div style="display:flex;gap:8px"><input id="code" required placeholder="验证码"><button type="button" class="btn ghost" onclick="toast('验证码已发送（演示）')">获取验证码</button></div><button class="btn" style="width:100%">登录 / 注册</button></form>`}
function doLogin(e){e.preventDefault();const email=$("#email").value;let u=store.user;
 if(!u||u.email!==email)u={email,points:0,forever:false,unlocked:[],favs:[],orders:[]};
 store.user=u;authbar();toast("登录成功");location.hash="#/me";return false}
function me(){const u=store.user;if(!u)return location.hash="#/login";const ts=store.templates;
 $("#app").innerHTML=`<h2 class="sec">个人中心</h2><p>${esc(u.email)} · ${u.forever?"永久会员（全站解锁）":"积分余额 "+u.points}</p><p><a class="btn" href="#/pricing">充值 / 订阅</a> <button class="btn ghost" onclick="localStorage.removeItem('ls_user');authbar();location.hash='#/'">退出</button></p>
 <h2 class="sec">已解锁</h2><div class="grid">${ts.filter(t=>unlocked(t)).map(card).join("")||"<p>暂无</p>"}</div>
 <h2 class="sec">我的收藏</h2><div class="grid">${ts.filter(t=>u.favs.includes(t.id)).map(card).join("")||"<p>暂无</p>"}</div>
 <h2 class="sec">订单记录</h2><table><tr><th>订单号</th><th>商品</th><th>金额</th><th>时间</th></tr>${u.orders.map(o=>`<tr><td>${o.id}</td><td>${o.name}</td><td>¥${o.price}</td><td>${o.time}</td></tr>`).join("")||'<tr><td colspan="4">暂无</td></tr>'}</table>`}
function admin(){const ts=store.templates;$("#app").innerHTML=`<h2 class="sec">后台（简单版）</h2><p style="color:#888">模板增删改存本地演示；正式版接数据库并加管理员鉴权。分类：${CATEGORIES.map(c=>c[1]).join(" / ")}</p>
 <form class="box" style="margin:20px 0" onsubmit="return addTpl(event)"><h3>新增模板</h3><input id="at" required placeholder="标题"><select id="ac">${CATEGORIES.map(c=>`<option value="${c[0]}">${c[1]}</option>`).join("")}</select><input id="ap" type="number" min="10" max="50" value="20" placeholder="积分价格 10-50"><textarea id="az" required placeholder="中文提示词"></textarea><button class="btn">添加</button></form>
 <table><tr><th>标题</th><th>分类</th><th>积分</th><th>解锁</th><th></th></tr>${ts.map(t=>`<tr><td>${esc(t.title)}</td><td>${t.catName}</td><td>${t.points}</td><td>${t.unlocks}</td><td><button class="btn ghost" onclick="delTpl(${t.id})">删除</button></td></tr>`).join("")}</table>
 <h2 class="sec">订单查看</h2><p>正式版从数据库读取全部订单；演示版见个人中心订单记录。</p>`}
function addTpl(e){e.preventDefault();const c=CATEGORIES.find(x=>x[0]===$("#ac").value);const ts=store.templates;
 ts.unshift({id:Date.now(),cat:c[0],catName:c[1],icon:c[2],color:c[3],title:$("#at").value,tool:"即梦",points:+$("#ap").value,unlocks:0,favs:0,created:"",promptZh:$("#az").value,promptEn:"",params:"",tips:""});
 store.templates=ts;toast("已添加");admin();return false}
function delTpl(id){store.templates=store.templates.filter(t=>t.id!==id);admin()}
function route(){authbar();const h=location.hash.slice(2)||"";const[path,qs]=h.split("?");const q=new URLSearchParams(qs||"");const seg=path.split("/");
 if(seg[0]==="category")category(seg[1]||"all",q.get("q")||"",q.get("sort")||"hot");
 else if(seg[0]==="template")detail(seg[1]);
 else if(seg[0]==="pricing")$("#app").innerHTML=`<h2 class="sec">定价</h2><p>永久订阅 299 元解锁全站；或买积分包，单模板 10–50 积分解锁。</p>${pricingHtml()}`;
 else if(seg[0]==="login")login();else if(seg[0]==="me")me();else if(seg[0]==="admin")admin();else home();
 scrollTo(0,0)}
addEventListener("hashchange",route);route();
