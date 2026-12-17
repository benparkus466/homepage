/* Wiki enhancements for pre-rendered pages. No server or package dependencies. */
function mountParkusWiki(env) {
  'use strict'
  env = env || {}
  const host = env.host || document
  const find = (s, parent=host) => parent.querySelector(s)
  const list = (s, parent=host) => Array.from(parent.querySelectorAll(s))
  const wiki = find('.wiki')
  if (!wiki) return
  const ko = (env.lang || document.documentElement.lang) === 'ko'
  const T = (en,kr) => ko ? kr : en
  const lang = T('en','ko'), alt=T('ko','en')
  const scope = env.signal ? {signal:env.signal} : {}
  const on = (el,name,cb,opts={}) => el.addEventListener(name,cb,{...scope,...opts})
  const make = (tag, txt, cls) => {
    const e=document.createElement(tag)
    if (txt) e.textContent=txt
    if (cls) e.className=cls
    return e
  }
  const idTarget = v => list('[id]',wiki).find(e=>e.id===v || e.dataset.alias===v)
  const all = find('#all'), articleDocs=list('[data-entry]',wiki)
  const first = articleDocs[0].id
  const entries = articleDocs.concat(list('[data-concepts] .concept',wiki))
  const toc = find('.wk-toc'), links = find('#wiki-contents'), tools = list('.wk-tools',wiki)
  const form=find('.wk-search'), input=find('input',form), suggestions=find('#suggestions',form)
  const dialog=find('.wk-dialog'), dialogBody=find('.wk-detail'), title=find('#detail-heading')
  const small=matchMedia('(max-width: 57rem)'), phone=matchMedia('(max-width: 38rem)')
  const langLink=find('.langswitch'), readHash=() => {
    try {return decodeURIComponent(location.hash.slice(1)) || first} catch {return first}
  }
  let article=articleDocs[0], where='', items=[], tab='article', hideTimer
  let selected=-1, matches=[]
  const displayName=(e,which=lang)=>e.dataset[which] || e.dataset.en || e.id
  const link = (e, tag='a') => {
    const el=make(tag)
    el.append(make('strong',displayName(e)))
    if(ko && displayName(e,alt)) el.append(make('span',displayName(e,alt),'sheet__label'))
    if(!ko && e.matches('.concept') && e.dataset.overview==='Definition pending.') el.append(make('span','Pending','sheet__label'))
    if(tag==='a') el.href='#'+e.id
    return el
  }
  for (const c of entries.filter(e=>e.matches('.concept'))) {
    for (const l of ['en','ko']) c.dataset[l]=find('.concept__'+l,c)?.textContent||''
    const gloss=find('.concept__gloss',c)
    if(ko && gloss?.textContent==='Definition pending.') gloss.textContent='정의를 기다리는 항목입니다.'
    c.dataset.overview=gloss?.textContent||''
  }
  const sorted=entries.slice().sort((a,b)=>displayName(a).localeCompare(displayName(b),lang))
  for(const e of sorted) {
    const a=link(e)
    if(e.dataset.overview) a.append(make('p',e.dataset.overview))
    find('.wk-list').append(a)
  }
  function relocateFigures() {
    for(const e of articleDocs) {
      const fig=find('.wk-box',e), read=find('.wk-read',e)
      if(!fig) continue
      if (phone.matches) find(':scope > p',read).after(fig)
      else read.prepend(fig)
    }
  }
  relocateFigures()
  on(phone,'change',relocateFigures)
  function setToc(open) {
    toc.classList.toggle('is-open',open)
    find('[data-action=toc]').setAttribute('aria-expanded',String(!small.matches||open))
  }
  function closeMenus(except=null) {
    tools.forEach(m=>{if(m!==except)m.open=false})
    if(except!==toc)setToc(false)
    if(except!==form)resetResults()
  }
  function setSide(show) {
    wiki.classList.toggle('wk-no-rail',!show)
    setToc(false)
  }
  function reading(value) {
    wiki.classList.toggle('is-reading',value)
    for (const b of list('[data-action=reading]',wiki))
      b.textContent=value?T('Show full layout','기본 보기'):T('Focus on text','본문만 보기')
  }
  function spy() {
    const top=(find('.top')?.getBoundingClientRect().height||0)+42
    let current=0
    for(let i=1;i<items.length;i++){
      if(items[i].target.getBoundingClientRect().top<top) current=i
    }
    const end=window.innerHeight+window.scrollY>=document.documentElement.scrollHeight-3
    if(end && window.scrollY>0 && items.length>1) current=items.length-1
    if(article===all || article.matches('.concept'))current=items.findIndex(i=>i.target===article)
    items.forEach((x,i)=>{
      if(i===current) x.anchor.setAttribute('aria-current','location')
      else x.anchor.removeAttribute('aria-current')
    })
  }
  function buildToc() {
    links.replaceChildren()
    items=[]
    function append(target,label,num=null) {
      const a=make('a')
      a.href='#'+target.id
      a.append(make('span',num===null?'':String(num),'notation-tag'),make('span',label))
      links.append(a)
      items.push({target,anchor:a})
    }
    if (article===all || article.matches('.concept')) {
      append(all,T('All articles','모든 문서'))
      for(let i=0;i<sorted.length;i++)append(sorted[i],displayName(sorted[i]),i+1)
    } else {
      append(article,T('Beginning','처음 위치'))
      if(tab==='article')list('.wk-read h2',article).forEach((h,i)=>append(h,h.textContent,i+1))
      else append(find('.wk-works',article),find('[data-action=works]',article).getAttribute('aria-label'),1)
    }
    spy()
  }
  function switchTab(value) {
    tab=value
    if(article.matches('[data-entry]')) {
      find('.wk-read',article).hidden=tab!=='article'
      find('.wk-works',article).hidden=tab!=='works'
      for(const b of list('[data-action=article],[data-action=works]',article)) {
        if (b.dataset.action===tab)b.setAttribute('aria-current','page')
        else b.removeAttribute('aria-current')
      }
    }
    buildToc()
  }
  function alertUser(text) {
    const msg=find('.wk-message')
    msg.textContent=text
    clearTimeout(hideTimer)
    hideTimer=setTimeout(()=>msg.textContent='',2100)
  }
  function showDetail(header,body) {
    title.textContent=header
    dialogBody.replaceChildren(body)
    dialog.showModal()
    if(env.inline)dialog.scrollIntoView({block:'center',behavior:'instant'})
    find('[data-action=close]').focus({preventScroll:true})
  }
  async function copy(text,button=null) {
    try {
      if(!navigator.clipboard?.writeText)throw new Error('No clipboard')
      await navigator.clipboard.writeText(text)
      if (button) button.textContent=T('Copied','복사됨')
      else alertUser(T('Link copied','링크를 복사했습니다'))
    } catch (_) {
      const field=make('input')
      field.readOnly=true
      field.value=text
      if (dialog.open)dialog.close()
      showDetail(T('Select and copy','선택하여 복사'),field)
      field.focus()
      field.select()
    }
  }
  const permalink=()=>env.link?env.link(article.id):location.href.split('#')[0]+'#'+article.id
  function describe(kind) {
    const head=displayName(article)
    if(kind==='cite'){
      const citation='“'+head+'.” PARKUS Wiki. '+permalink()
      const group=make('div')
      const b=make('button',T('Copy citation','인용문 복사'),'wk-dialog-copy')
      b.type='button'
      b.onclick=()=>copy(citation,b)
      group.append(make('p',citation),b)
      showDetail(T('Cite this page','인용하기'),group)
    } else {
      const info=make('dl','','spec')
      const rows=[
        [T('Article','문서'),head],
        [T('Entry ID','항목 ID'),article.id],
        [T('Language','언어'),T('English','한국어')],
        [T('Sources','출처'),list('.wk-works li a',article).map(a=>a.textContent).join(' · ')],
        [T('References','각주'),String(list('.wk-refs li',article).length)]
      ]
      for(const [k,v] of rows) {
        const row=make('div','','spec__cell')
        row.append(make('dt',k),make('dd',v))
        info.append(row)
      }
      showDetail(T('Page information','문서 정보'),info)
    }
  }
  function show(id,initial=false) {
    if(!id || id==='top' || id==='main-content') id=first
    const node=idTarget(id)
    let target=node?.closest('[data-entry],.concept,#all')
    if(!target)target=articleDocs[0]
    const isAll=target===all, isShort=target.matches('.concept')
    const active=node?.closest('[data-entry],.concept,#all')?node:target
    const isWorks=!!node?.matches('.wk-works')
    article=target
    where=active.id
    closeMenus()
    input.value=''
    const card=find('.termcard')
    if(card) card.hidden=true
    for(const d of entries) d.hidden = d!==target
    all.hidden=!(isAll || isShort)
    find('.wk-list').hidden=!isAll
    find('h1',all).textContent=isShort?displayName(target):T('All articles','모든 문서')
    for(const el of list('.is-target',all))el.classList.remove('is-target')
    if(isShort) {const term=find('dt',target); if(term) term.hidden=true}
    switchTab(isWorks?'works':'article')
    const pageTitle=(isAll?T('All articles','모든 문서'):displayName(target))+' — '+T('Wiki','위키')+' — PARKUS'
    if(!env.inline) document.title=pageTitle
    if(!env.host && langLink)langLink.hash='#'+where
    for(const x of list('.wk-highlight',wiki))x.classList.remove('wk-highlight')
    if (node?.matches('.wk-refs li,sup'))node.classList.add('wk-highlight')
    if(!initial || active!==target || isShort) {
      if (active!==target && !isWorks) {
        node.scrollIntoView({block:'start',behavior:'instant'})
        const i=items.findIndex(x=>x.target===node)
        if(i>0)items.forEach((x,j)=>j===i?x.anchor.setAttribute('aria-current','location'):x.anchor.removeAttribute('aria-current'))
      } else if(env.toTop)env.toTop()
      else window.scrollTo({top:0,behavior:'instant'})
    }
    if(env.changed&&!initial)env.changed(where)
  }
  function navigate(id) {
    if(!id)return
    if(!env.inline && location.hash!=='#'+id) {
      try {history.pushState(null,'','#'+id)}
      catch {location.hash=id;return}
    }
    show(id)
  }
  for(const d of articleDocs) find('.wk-works',d).id=d.id+'-works'
  function resetResults() {
    selected=-1
    suggestions.hidden=true
    input.setAttribute('aria-expanded','false')
    input.removeAttribute('aria-activedescendant')
  }
  function mark(index) {
    selected=index
    list('[role=option]',suggestions).forEach((o,i)=>o.setAttribute('aria-selected',String(index===i)))
    if(index<0)input.removeAttribute('aria-activedescendant')
    else{
      const option=suggestions.children[index]
      input.setAttribute('aria-activedescendant',option.id)
      option.scrollIntoView({block:'nearest'})
    }
  }
  const normalize=text=>text.toLowerCase().normalize('NFKC').replace(/[\s‐‑–-]+/g,'')
  function results() {
    const q=normalize(input.value)
    if(!q){resetResults();return}
    const rate=e=>{
      const words=[displayName(e),displayName(e,alt),e.id].map(normalize)
      if(words.includes(q))return 0
      if(words.some(s=>s.startsWith(q)))return 1
      if(words.some(s=>s.includes(q))||normalize(e.dataset.synonyms||'').includes(q))return 2
      return 3
    }
    matches=sorted.filter(e=>rate(e)<3).sort((a,b)=>rate(a)-rate(b))
    suggestions.replaceChildren()
    selected=-1
    matches.forEach((e,i)=>{
      const opt=link(e)
      opt.id='wk-match-'+i
      opt.setAttribute('role','option')
      opt.setAttribute('aria-selected','false')
      suggestions.append(opt)
    })
    if(!matches.length){
      const msg=make('p',T('No article found.','검색 결과가 없습니다.'))
      msg.setAttribute('role','status')
      const see=make('a',T('Browse all articles','모든 문서 보기'))
      see.href='#all'
      suggestions.append(msg,see)
    }
    suggestions.hidden=false
    input.setAttribute('aria-expanded','true')
    input.removeAttribute('aria-activedescendant')
  }
  on(input,'input',results)
  on(input,'focus',results)
  on(input,'keydown',e=>{
    if(e.isComposing)return
    if(e.key==='Enter'){submitSearch(e);return}
    if(['ArrowDown','ArrowUp'].includes(e.key)){
      e.preventDefault()
      if(suggestions.hidden)results()
      if (!suggestions.hidden && matches.length) mark(selected<0?(e.key==='ArrowDown'?0:matches.length-1):(selected+(e.key==='ArrowDown'?1:-1)+matches.length)%matches.length)
    }
  })
  function submitSearch(e) {
    e.preventDefault()
    if(!input.value.trim()){navigate('all');return}
    if(suggestions.hidden)results()
    if(matches.length) {
      input.blur()
      navigate(matches[Math.max(selected,0)].id)
    } else input.focus()
  }
  on(form,'submit',submitSearch)
  on(find('[type=submit]',form),'click',submitSearch)
  on(document,'keydown',e=>{
    if (e.key==='Escape') {closeMenus();if(dialog.open)dialog.close();return}
    if(e.key==='/' && !e.ctrlKey && !e.altKey && !e.metaKey && !dialog.open && !e.composedPath()[0].matches?.('input,textarea,[contenteditable]')){
      e.preventDefault();input.focus();input.select()
    }
  })
  on(document,'click',e=>{
    const element=e.composedPath()[0]
    if(!element.closest)return
    if(!wiki.contains(element)){closeMenus();return}
    closeMenus(element.closest('.wk-tools,.wk-toc,.wk-search'))
    const a=element.closest('a[href^="#"]')
    if(a && !e.metaKey && !e.ctrlKey && !e.altKey && !e.shiftKey) {
      e.preventDefault()
      navigate(a.getAttribute('href').slice(1))
      return
    }
    const b=element.closest('[data-action]')
    if(!b)return
    const op=b.dataset.action
    if(op!=='toc')closeMenus()
    switch(op){
      case 'random':{
        const choices=articleDocs.filter(d=>d!==article)
        navigate(choices[Math.floor(Math.random()*choices.length)].id)
        break
      }
      case 'article':case 'works':{
        const target=article.id+(op==='works'?'-works':'')
        if(env.inline){where=target;env.changed?.(target)}
        else if(where!==target) {
          try {history.pushState(null,'','#'+target)} catch {location.hash=target}
          where=target
        }
        switchTab(op)
        if(!env.host&&langLink)langLink.hash='#'+where
        break
      }
      case 'hide-toc':setSide(false);find('.wk-reopen').focus();break
      case 'open-toc':setSide(true);find('[data-action=toc]').focus();break
      case 'toc':if(small.matches)setToc(!toc.classList.contains('is-open'));else setSide(false);break
      case 'copy':copy(permalink());break
      case 'reading':reading(!wiki.classList.contains('is-reading'));break
      case 'info':case 'cite':describe(op);break
      case 'zoom':{
        const graphic=find('svg:not(.wk-icon)',b)
        if(graphic) showDetail(b.dataset.title,graphic.cloneNode(true))
        break
      }
      case 'close':dialog.close();break
    }
  })
  on(dialog,'click',e=>{
    const rect=dialog.getBoundingClientRect()
    if(e.target===dialog && (e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom))dialog.close()
  })
  if(!env.inline)on(window,'hashchange',()=>show(readHash()))
  on(window,'scroll',spy,{passive:true})
  on(small,'change',()=>setToc(false))
  const initial=env.initial || (env.inline?first:readHash())
  show(initial,true)
  return {current:()=>where,go:navigate,side:setSide,reading}
}
mountParkusWiki()
