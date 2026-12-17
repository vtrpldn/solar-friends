// Keep filters, choices and native input state when changing sections within a page.
export function pageSections(root, label, pages) {
  const nav=document.createElement('nav');
  nav.className='almanac-sections';
  nav.setAttribute('aria-label',label);
  root.prepend(nav);
  function show(id) {
    root.dataset.section=id;
    pages.forEach(([key,,panel],i)=>{
      nav.children[i].setAttribute('aria-pressed',String(key===id));
      panel.hidden=key!==id;
    });
  }
  for(const [id,text,panel] of pages) {
    const tab=document.createElement('button');
    tab.type='button';
    tab.textContent=text;
    tab.dataset.pageSection=id;
    panel.id=root.id+'-'+id;
    tab.setAttribute('aria-controls',panel.id);
    tab.onclick=()=>{
      show(id);
      root.closest('.management-main').scrollTop=0;
    };
    nav.append(tab);
  }
  show(pages.some(([key])=>key===root.dataset.section)?root.dataset.section:pages[0][0]);
}
