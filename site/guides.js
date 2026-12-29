/* Shared editorial content for the 3D classroom and the lightweight material pages. */
window.valientesGuides = (() => {
  const labels = {ideas:'Ideas para enseñar',curriculo:'Currículo',planeacion:'NEM y planeación'};
  const node = (tag,text,className) => {
    const element=document.createElement(tag);
    if(text)element.textContent=text;
    if(className)element.className=className;
    return element;
  };

  function bookNotes(host,guide) {
    host.replaceChildren();
    if(!guide)return;
    guide.sections.forEach((section,index)=>{
      const block=node('details',null,'lesson-note');
      block.open=index===0;
      block.append(node('summary',section.heading),node('p',section.text));
      host.append(block);
    });
  }

  function desk(host,guides,selectedId,onChoice) {
    const records=guides.filter(guide=>Object.hasOwn(labels,guide.id));
    const current=records.find(guide=>guide.id===selectedId)||records[0];
    if(!current)return;
    const rail=node('div',null,'guide-rail');
    const choices=node('nav',null,'guide-choices');
    choices.setAttribute('aria-label','Materiales del escritorio');
    for(const guide of records){
      const button=node('button',labels[guide.id]);
      button.type='button';
      button.setAttribute('aria-pressed',String(guide.id===current.id));
      button.onclick=()=>{if(guide.id!==current.id)onChoice(guide.id);};
      choices.append(button);
    }
    const art=node('img');
    art.src='assets/valientes/coleccion.png';
    art.alt='Portadas de Español, Matemáticas y Ciencias de tercer grado de Valientes.';
    art.width=art.height=1188;
    rail.append(choices,art);
    const content=node('section',null,'guide-copy');
    content.dataset.guide=current.id;
    const heading=node('h3',current.title);
    heading.tabIndex=-1;
    const sections=node(current.id==='ideas'?'ol':'ul',null,'guide-sections');
    for(const part of current.sections){
      const row=node('li');
      row.append(node('h4',part.heading),node('p',part.text));
      sections.append(row);
    }
    const source=node('a','Ver lámina original');
    source.href='assets/valientes/'+current.id+'.png';
    source.target='_blank';
    source.rel='noopener noreferrer';
    content.append(heading,node('p',current.description),sections,source);
    host.replaceChildren(rail,content);
  }
  return {desk,bookNotes};
})();
