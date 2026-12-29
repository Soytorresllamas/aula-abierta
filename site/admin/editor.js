import {GithubCatalogue} from './github.mjs?v=banca1';
import {emptySpread} from './catalogue.mjs?v=banca1';
const $=id=>document.getElementById(id);
const specs={
 spread:{label:'Doble página de Español 1',where:'Carga la actividad, elige el apoyo de la banca y marca «Visible en el aula» para publicarla en el pupitre.',fields:[['title','Título de la actividad'],['instruction','Consigna para el grupo (opcional)','area'],['url','Archivo o enlace directo (PDF, JPG, PNG o WebP)','wide'],['supportId','Apoyo de la banca','support']]},
 guides:{label:'Escritorio y libro',where:'Las tres fichas del escritorio y la presentación de Español 1 se muestran también en la vista de materiales.',fields:[['title','Título','wide'],['description','Introducción','area']]},
 video:{label:'Video',where:'Deja el enlace vacío para ocultar la reproducción. Al publicar un video, se activará el proyector.',fields:[['title','Título'],['url','Video de Vimeo o archivo MP4','wide']]},
 samples:{label:'Muestras',where:'Se consultan al abrir el libro Valientes en el pupitre.',fields:[['title','Título'],['description','Descripción','area'],['url','Enlace o archivo (opcional)','wide']]},
 materials:{label:'Materiales didácticos',where:'Se consultan en Materiales y también en la banca cuando está visible.',fields:[['title','Título'],['description','Instrucciones o descripción','area'],['url','Enlace o archivo (opcional)','wide']]},
 books:{label:'Libros',where:'Los primeros nueve títulos visibles ocupan el librero. El catálogo muestra la colección completa.',fields:[['title','Título'],['author','Autoría'],['age','Edad sugerida'],['grade','Grado'],['theme','Tema o género'],['url','Ficha del libro (opcional)'],['asset','Portada','wide']]},
 supports:{label:'Apoyos',where:'Las cuatro fichas se conservan aunque ocultes la banca.',fields:[['object','Nombre del objeto'],['title','Título de la ficha'],['description','Descripción','area'],['example','Ejemplo en el aula','area'],['prompt','Consigna','area'],['color','Color','color']]}
};
const movable=['samples','materials','books'];
const single=key=>key==='video'||key==='spread';
const accept={spread:'application/pdf,image/jpeg,image/png,image/webp',video:'video/mp4',books:'image/jpeg,image/png,image/webp',samples:'application/pdf,image/jpeg,image/png,image/webp,video/mp4',materials:'application/pdf,image/jpeg,image/png,image/webp,video/mp4'};
let service,snapshot,watchId=0;
let doc,group='video',dirty=false,saving=false,uploads=0,conflict=false;
const el=(tag,txt)=>{const n=document.createElement(tag);if(txt!=null)n.textContent=txt;return n;};
function button(label,run){const b=el('button',label);b.type='button';b.onclick=run;return b;}
function notice(text){$('notice').textContent=text;}
function status(){
  $('save').disabled=!dirty||saving||uploads>0||conflict;
  $('save').textContent=saving?'Guardando…':'Guardar y publicar';
  $('publish-again').disabled=saving||dirty||uploads>0||conflict;
  $('logout').disabled=saving||uploads>0;
  const last=doc.updatedAt?new Intl.DateTimeFormat('es-MX',{dateStyle:'medium',timeStyle:'short'}).format(new Date(doc.updatedAt)):null;
  $('publication').textContent=dirty?'Hay cambios sin guardar.':(last?'Último guardado en GitHub · '+last:'Catálogo inicial');
}
function changed(){dirty=true;notice('');status();}
function hydrate(next) {
 snapshot=next;doc=structuredClone(next.doc);doc.spread??=emptySpread();dirty=false;conflict=false;
 $('reload').hidden=true;$('gate').hidden=true;$('desk').hidden=false;$('logout').hidden=false;
 $('publish-again').hidden=true;notice('');render();status();
}
async function checkDeployment(target,watch=false) {
 const current=++watchId;
 const url=new URL('../catalog.json',location.href);
 for(let pass=0;pass<(watch?24:1);pass++){
  if(current!==watchId)return;
  try{
   url.searchParams.set('check',Date.now());
   const response=await fetch(url,{cache:'no-store',credentials:'omit'});
   if(!response.ok)throw new Error();
   const live=await response.json();
   if(current!==watchId)return;
   if(live.revision===target.revision && live.updatedAt===target.updatedAt){
    $('deploy-status').textContent='La revisión '+target.revision+' ya está visible en el aula.';
    $('publish-again').hidden=true;return;
   }
   if(live.revision>target.revision){
    $('deploy-status').textContent='Ya se publicó una revisión posterior. Carga la última versión de GitHub.';
    conflict=true;$('reload').hidden=false;status();return;
   }
  }catch{if(current!==watchId)return;}
  if(!watch)break;
  await new Promise(resolve=>setTimeout(resolve,6000));
 }
 if(current!==watchId)return;
 $('deploy-status').textContent='La revisión '+target.revision+' está guardada. Comprueba el despliegue en GitHub o reintenta la publicación.';
 $('publish-again').hidden=false;status();
}
async function load(){
 try{hydrate(await service.load());void checkDeployment(doc);}catch(e){notice(e.message);}
}
$('login').onsubmit=async event=>{
 event.preventDefault();
 const token=$('token').value.trim();if(!token)return;
 const form=event.currentTarget;form.inert=true;$('gate-message').textContent='Conectando con GitHub…';
 try{
  const candidate=new GithubCatalogue(token);
  const next=await candidate.connect();service=candidate;hydrate(next);
  void checkDeployment(doc);
 }catch(e){$('gate-message').textContent=e.message;}
 finally{$('token').value='';form.inert=false;}
};
function nav(){
 $('sections').replaceChildren();
 for(const [key,s] of Object.entries(specs)){
  if(key==='guides'&&!doc.guides)continue;
  const b=button(s.label,()=>{group=key;render();});
  b.setAttribute('aria-pressed',String(group===key));
  if(!single(key)){const n=el('span',key==='supports'?(doc.benchVisible?'Visible':'Oculta'):doc[key].length);n.className='badge';b.append(n);}
  $('sections').append(b);
 }
}
function uploadPicker(grid,item,key,input){
 const box=el('div');box.className='upload';
 const label=el('label',group==='books'?'Subir portada':group==='video'?'Subir video MP4':'Subir archivo');
 const control=el('input');control.type='file';control.accept=accept[group];label.append(control);box.append(label,el('p','Hasta 25 MB por archivo. También puedes pegar un enlace.'));
 const result=el('p');result.setAttribute('role','status');box.append(result);grid.append(box);
 const forBook=group==='books',allowedTypes=accept[group].split(',');
 control.onchange=async()=>{
  const file=control.files[0];if(!file)return;
  if(file.size>25*1024*1024){result.textContent='El archivo supera los 25 MB.';control.value='';return;}
  uploads++;status();control.disabled=true;input.readOnly=true;
  result.textContent='Subiendo '+file.name+'…';
  try{
   let w,h;
   if(forBook){const bitmap=await createImageBitmap(file);w=bitmap.width;h=bitmap.height;bitmap.close();}
   const out=await service.upload(file,allowedTypes);
   item[key]=out.url;input.value=out.url;
   if(forBook){item.width=w;item.height=h;}
   dirty=true;notice('Archivo cargado. Guarda los cambios para continuar.');
   result.textContent='Archivo listo: '+file.name;
  }catch(e){result.textContent=e.message||'No se pudo subir el archivo.';notice(result.textContent);}
  finally{uploads--;status();control.disabled=false;input.readOnly=false;control.value='';}
 };
}
function record(item,i,expanded){
 const detail=el('details');detail.className='record';detail.open=expanded;
 const summary=el('summary');const name=el('span',item.title||'Nuevo elemento');summary.append(name);
 if(item.visible===false){const hidden=el('span','Oculto');hidden.className='item-status';summary.append(hidden);}
 detail.append(summary);
 const grid=el('div');grid.className='form-grid';detail.append(grid);
 for(const [key,caption,kind] of specs[group].fields){
  const label=el('label',caption);label.className='field'+(kind==='wide'||kind==='area'?' wide':'');
  const input=el(kind==='area'?'textarea':kind==='support'?'select':'input');
  if(kind==='support'){
   input.add(new Option('Selecciona un apoyo',''));
   doc.supports.forEach(s=>input.add(new Option(s.object+' · '+s.title,s.id)));
  }
  input.value=item[key]||'';
  if(kind==='color')input.type='color';
  if(['asset','url'].includes(key)){input.spellcheck=false;input.autocapitalize='off';input.inputMode='url';}
  input.oninput=()=>{item[key]=input.value;if(key==='title')name.textContent=item.title||'Nuevo elemento';changed();};
  label.append(input);grid.append(label);
  if((group==='books'&&key==='asset')||(group!=='books'&&key==='url'))uploadPicker(grid,item,key,input);
 }
 if(group==='guides'){
  const location=el('span',item.id==='libro'?'Libro de Español 1':'Escritorio');
  location.className='item-status';summary.append(location);
  item.sections.forEach((section,index)=>{
   const heading=el('label','Encabezado '+(index+1)),text=el('label','Texto '+(index+1));
   heading.className=text.className='field wide';
   const title=el('input'),copy=el('textarea');
   title.value=section.heading;copy.value=section.text;
   title.oninput=()=>{section.heading=title.value;changed();};
   copy.oninput=()=>{section.text=copy.value;changed();};
   heading.append(title);text.append(copy);grid.append(heading,text);
  });
 }
 if(group==='spread'){
  const label=el('label'),visible=el('input');visible.type='checkbox';visible.checked=item.visible;
  visible.onchange=()=>{item.visible=visible.checked;changed();render();};
  label.className='actions';label.append(visible,'Visible en el aula');grid.append(label);
 }
 if(movable.includes(group)){
  const actions=el('div');actions.className='actions';
  const visible=el('label'), checkbox=el('input');checkbox.type='checkbox';checkbox.checked=item.visible!==false;
  checkbox.onchange=()=>{item.visible=checkbox.checked;changed();render(i);};visible.append(checkbox,document.createTextNode('Visible en el aula'));
  const swap=(j)=>{const items=doc[group];[items[i],items[j]]=[items[j],items[i]];changed();render(j);};
  const up=button('Subir',()=>swap(i-1)),down=button('Bajar',()=>swap(i+1));up.disabled=!i;down.disabled=i===doc[group].length-1;
  const remove=button('Quitar',()=>{if(confirm('¿Quitar «'+(item.title||'Nuevo elemento')+'» del catálogo? El cambio se aplicará cuando publiques.')){doc[group].splice(i,1);changed();render();}});
  remove.className='remove';actions.append(visible,up,down,remove);grid.append(actions);
 }
 return detail;
}
function benchSwitch(){
 const label=el('label');label.className='bench-switch';
 const toggle=el('input');toggle.type='checkbox';toggle.setAttribute('role','switch');
 toggle.checked=doc.benchVisible===true;
 const state=el('span',toggle.checked?'Visible':'Oculta');
 state.setAttribute('aria-hidden','true');
 label.append(toggle,'Mostrar banca de apoyos',state);
 toggle.onchange=()=>{
  doc.benchVisible=toggle.checked;
  state.textContent=toggle.checked?'Visible':'Oculta';
  changed();nav();
 };
 return label;
}
function render(openIndex){
 nav();const s=specs[group];$('section-title').textContent=s.label;$('where').textContent=s.where;
 $('add').hidden=!movable.includes(group);$('entries').replaceChildren();
 if(group==='supports')$('entries').append(benchSwitch());
 if(group==='spread'&&!doc.benchVisible)$('where').textContent='Carga la actividad y marca «Visible en el aula». El apoyo es opcional mientras la banca esté oculta.';
 const items=single(group)?[doc[group]]:doc[group];
 if(!items.length){const empty=el('p','Todavía no hay elementos en esta sección.');empty.className='empty';$('entries').append(empty);}
 items.forEach((x,i)=>$('entries').append(record(x,i,i===openIndex||single(group))));
}
$('add').onclick=()=>{
 const row={id:crypto.randomUUID(),title:'',visible:true};
 for(const [key] of specs[group].fields)row[key]='';
 if(group==='books'){row.width=2;row.height=3;}
 const idx=doc[group].push(row)-1;changed();render(idx);
 const current=$('entries').children[idx];current.querySelector('input')?.focus();
};
async function publish(saveFirst){
 if(saving||uploads||conflict||(!saveFirst&&dirty))return;
 ++watchId;saving=true;status();$('editor').inert=true;$('sections').inert=true;$('reload').disabled=true;
 let privateReady=!saveFirst;
 try{
  if(saveFirst){hydrate(await service.save(doc,snapshot.sha));privateReady=true;}
  $('deploy-status').textContent='Revisión guardada. Enviando al repositorio público…';
  await service.publish(snapshot);
  $('publish-again').hidden=true;$('deploy-status').textContent='GitHub recibió la revisión '+doc.revision+'. Esperando el despliegue de Pages…';
  void checkDeployment(snapshot.doc,true);
 }catch(e){
  notice(e.message);
  if(e.status===409){conflict=true;$('reload').hidden=false;}
  if(privateReady){$('publish-again').hidden=false;$('deploy-status').textContent='El catálogo está guardado en el repositorio privado. La publicación requiere atención.';}
 }finally{saving=false;$('editor').inert=false;$('sections').inert=false;$('reload').disabled=false;status();}
}
$('save').onclick=()=>publish(true);
$('publish-again').onclick=()=>publish(false);
$('reload').onclick=()=>{if(!dirty||confirm('Se reemplazarán las ediciones de esta pestaña con la última versión guardada en GitHub.'))void load();};
$('logout').onclick=()=>location.reload();
window.addEventListener('beforeunload',event=>{if(dirty||uploads||saving){event.preventDefault();event.returnValue='';}});
