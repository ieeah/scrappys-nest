const H={common:'#6C6C6C',uncommon:'#26BF57',rare:'#00A8F2',epic:'#CC3099',legendary:'#ffc600',amplified:'#f59e0b'};
export const RAR={common:'Comune',uncommon:'Non comune',rare:'Raro',epic:'Epico',legendary:'Leggendario',amplified:'Amplificato'};
const RAW=`battery|Batteria|uncommon|Topside Material
durable-cloth|Tessuto resistente|uncommon|Refined Material
magnetic-accelerator|Acceleratore Magnetico|epic|Refined Material
candleberries|Baccandele|rare|Nature
mechanical-components|Componenti meccanici|uncommon|Refined Material
advanced-mechanical-components|Componenti meccanici avanzati|rare|Refined Material
electrical-components|Componenti elettrici|uncommon|Refined Material
advanced-electrical-components|Componenti elettrici avanzati|rare|Refined Material
metal-parts|Componenti metallici|common|Basic Material
plastic-parts|Componenti plastici|common|Basic Material
rubber-parts|Componenti di gomma|common|Basic Material
fabric|Tessuto|common|Basic Material
wires|Cavi|uncommon|Topside Material
arc-motion-core|Nucleo di movimento ARC|rare|Topside Material
industrial-battery|Batteria industriale|rare|Recyclable
arc-powercell|Cella di energia ARC|common|Topside Material
mini-pump|Mini pompa|uncommon|Recyclable
calculator|Calcolatrice|rare|Topside Material
planks|Tavole|common|Basic Material
battered-paperback|Tascabile rovinato|common|Research Item
sheet-metal|Lamina di metallo|common|Basic Material
arc-alloy|Lega ARC|uncommon|Topside Material
chemicals|Sostanze chimiche|common|Basic Material
crude-explosives|Esplosivi grezzi|uncommon|Refined Material
damaged-heat-sink|Dissipatore di calore danneggiato|rare|Recyclable
snitch-scanner|Scanner Snitch|uncommon|Recyclable
toaster|Tostapane|rare|Recyclable
fireball-burner|Bruciatore palla di fuoco|uncommon|Recyclable
steel-cable|Cavo d'acciaio|rare|Recyclable
cable-stripper|Spella-filo|uncommon|Topside Material
rusted-gear|Ingranaggio arrugginito|rare|Recyclable
sentinel-part|Nucleo di fuoco della sentinella|rare|Recyclable
radial-press|Pressa radiale|epic|Topside Material
emperor-modulator|Modulatore dell'Imperatore|legendary|Topside Material
raider-logbook|Diario di bordo del Raider|uncommon|Research Item
skulker-targeter|Mirino Skulker|uncommon|Recyclable
rusted-tools|Strumenti arrugginiti|rare|Recyclable
wasp-driver|Driver di vespa|rare|Recyclable
camera|Fotocamera base|uncommon|Quick Use
bantam|Bantam I|uncommon|Weapon
harmonica|Armonica|uncommon|Quick Use
grappling-hook|Rampino|uncommon|Quick Use
stiletto|Stiletto I|uncommon|Weapon
anvil-iv|Incudine IV|rare|Weapon
raider-tokens|Raider Tokens|common|Currency
train-whistle-backpack-attachment|Train Whistle (Attacco zaino)|common|Cosmetic
steamwright-backpack|Steamwright (Zaino)|common|Cosmetic
caposta-outfit|Caposta (Outfit)|common|Outfits
whistle-bundle-backpack-charm|Whistle Bundle (Ciondolo)|common|Cosmetic
choo-choo-emote|Choo-Choo (Emote)|common|Cosmetic
advanced-camera-blueprint|Progetto Fotocamera avanzata|legendary|Blueprint|advanced-camera
angled-grip-ii-recipe|Progetto Impugnatura angolata II|legendary|Blueprint|angled-grip-ii
anvil-recipe|Progetto Incudine|legendary|Blueprint|anvil
aphelion-rifle-blueprint|Progetto Aphelion|legendary|Blueprint|aphelion-rifle
banjo-blueprint|Progetto Banjo|legendary|Blueprint|banjo
bantam-blueprint|Progetto Bantam|legendary|Blueprint|bantam
barricade-kit-recipe|Progetto kit barricata|legendary|Blueprint|barricade-kit
alpine-wardrobe-design|Design guardaroba alpino|epic|Design|alpine-wardrobe
archive-floor-lamp-design|Design lampada da terra archivio|epic|Design|archive-floor-lamp
barstool-design|Design sgabello da bar|common|Design|barstool
battered-aviary-table-design|Design tavolo voliera malconcio|rare|Design|battered-aviary-table
battered-bureau-sofa-design|Design divano da ufficio malconcio|uncommon|Design|battered-bureau-sofa
battered-den-bed-design|Design letto tana malconcio|common|Design|battered-den-bed
bulwark-stencil|Bulwark Stencil|legendary|Stencil
cerulean-stencil|Cerulean Stencil|rare|Stencil
dragons-breath-stencil|Dragon's Breath Stencil|legendary|Stencil
empyrean-stencil|Empyrean Stencil|epic|Stencil
fortuna-stencil|Fortuna Stencil|epic|Stencil
garnet-stencil|Garnet Stencil|uncommon|Stencil
amplification-module-mk-i|Modulo di amplificazione MK. I|amplified|Topside Material
amplification-module-mk-ii|Modulo di amplificazione MK. II|amplified|Topside Material
amplification-module-mk-iii|Modulo di amplificazione MK. III|amplified|Topside Material
amplification-module-mk-iv|Modulo di amplificazione MK. IV|amplified|Topside Material
fried-motherboard|Scheda madre fritta|rare|Recyclable
leaper-pulse-unit|Unità a impulso Leaper|epic|Recyclable
motor|Motore|rare|Recyclable
arc-circuitry|Circuiti ARC|rare|Topside Material
bombardier-cell|Cella del bombardiere|epic|Recyclable
epoxy-bucket|Secchio di resina epossidica|rare|Recyclable
hand-drill|Trapano manuale|rare|Topside Material
laser-level|Livella laser|epic|Topside Material
insulation-roll|Rotolo isolante|epic|Recyclable
differential-microphone|Microfono differenziale|rare|Recyclable
exodus-technical-handbook|Manuale tecnico dell'Esodo|rare|Research Item
bully-fragmenter|Frammentatore Bully|epic|Recyclable
thermal-shaker|Agitatore termico|epic|Recyclable
arc-data-module|Modulo dati ARC|epic|Research Item
frigate-inductor|Induttore di Fregata|legendary|Topside Material`;
export const ITEMS={};
RAW.split('\n').forEach(l=>{const [id,name,rarity,type,file]=l.split('|');ITEMS[id]={id,name,rarity,type,file:file||id}});
const CAT={'Basic Material':'material','Refined Material':'material','Topside Material':'material','Recyclable':'material','Nature':'nature','Research Item':'research-item','Blueprint':'blueprint','Design':'design','Stencil':'stencil','Weapon':'weapon','Quick Use':'utility','Cosmetic':'outfit','Outfits':'outfit','Currency':'misc'};
const AMP='linear-gradient(to top, #F08524 0% 8%, #B46624 8% 16%, #894F26 16% 24%, #693E25 24% 32%, #563427 32%, #1C1A25 100%)';
const GRID="url(\"data:image/svg+xml,"+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"><path d="M11 0h2v8h-2zM11 16h2v8h-2zM0 11h8v2H0zM16 11h8v2h-8z" fill="rgb(133 149 177 / 0.18)"/><path d="M11 8h2v3h3v2h-3v3h-2v-3H8v-3h3z" fill="rgb(133 149 177 / 0.58)"/></svg>')+"\")";
export const hexOf=(r)=>H[r]||H.common;
export const bgOf=(it)=>{const hex=hexOf(it.rarity);if(it.rarity==='amplified')return AMP;if(it.type==='Blueprint')return 'url(public/blueprint-bg.jpg) center / cover no-repeat, #0a0f1e';if(it.type==='Design')return `radial-gradient(circle at 0% 100%, ${hex}45 0%, transparent 82%), ${GRID} center / 24px 24px repeat, #182336`;return `radial-gradient(circle at 0% 100%, ${hex}40 0%, transparent 85%)`};
export const get=(id)=>ITEMS[id];
export const card=(id,o={})=>{const it=ITEMS[id];const hex=hexOf(it.rarity);return {id,name:it.name,hex,rarity:it.rarity,rarLabel:RAR[it.rarity],type:it.type,
  icon:'public/icons/items/'+it.file+'.webp',cat:'public/icons/categories/'+(CAT[it.type]||'misc')+'.webp',bg:bgOf(it),
  arc:(it.rarity==='amplified'||it.type==='Blueprint')?'none':'block',qty:o.qty||'',tl:o.tl||'',tlShow:o.tl?'block':'none',tlc:o.tlc||'#16B856',
  doneShow:o.done?'flex':'none'}};
const S=(id,have,need,serve,o={})=>({id,have,need,serve,done:have>=need,...o});
export const STASH=[
  S('snitch-scanner',1,6,[['Postazione di Funzionalità · Lv 2',6]],{tl:'Refiner',tlc:'#16B856'}),
  S('radial-press',0,3,[['Banco delle armi · Lv 4',3]]),
  S('magnetic-accelerator',1,3,[['Banco delle armi · Lv 4',3]],{tl:'Refiner Lv 3',tlc:'#f59e0b'}),
  S('emperor-modulator',0,1,[['Banco delle armi · Lv 4',1]]),
  S('electrical-components',3,9,[['Postazione di Funzionalità · Lv 2',5],['Scorte di crafting',4]],{tl:'Refiner Lv 1',tlc:'#16B856'}),
  S('arc-motion-core',2,5,[['Rifinitore · Lv 2',5]]),
  S('fireball-burner',5,8,[['Rifinitore · Lv 2',8]]),
  S('cable-stripper',0,3,[['Avamposto · Lv 2',3]]),
  S('sheet-metal',12,20,[['Avamposto · Lv 2',20]]),
  S('steel-cable',1,3,[['Avamposto · Lv 2',3]]),
  S('battered-paperback',2,5,[['Stazione di ricerca · Lv 1',5]]),
  S('battery',5,10,[['Scorte di crafting',10]],{tl:'Mercante',tlc:'#0ea5e9'}),
  S('metal-parts',38,60,[['Scorte di crafting',60]]),
  S('plastic-parts',7,15,[['Scorte di crafting',15]]),
  S('damaged-heat-sink',2,2,[['Postazione di Funzionalità · Lv 2',2]]),
  S('toaster',3,3,[['Rifinitore · Lv 2',3]]),
  S('planks',35,35,[['Stazione di ricerca · Lv 1',35]]),
  S('mini-pump',3,3,[['Stazione di ricerca · Lv 1',3]])];
export const GROUPS=[
  {name:'Postazione di Funzionalità',lv:'LV 1 → 2',status:'Mancano 9',sc:'#F4F6FA',segs:[2,1,0],items:[['damaged-heat-sink',2,2],['electrical-components',3,5],['snitch-scanner',1,6]]},
  {name:'Banco delle armi',lv:'LV 3 → 4',status:'Richiede Avamposto Lv 4',sc:'#f59e0b',segs:[2,2,1],items:[['radial-press',0,3],['magnetic-accelerator',1,3],['emperor-modulator',0,1]]},
  {name:'Rifinitore',lv:'LV 1 → 2',status:'Mancano 8',sc:'#F4F6FA',segs:[2,1,0],items:[['toaster',3,3],['arc-motion-core',2,5],['fireball-burner',5,8]]},
  {name:'Avamposto',lv:'LV 1 → 2',status:'Mancano 21',sc:'#F4F6FA',segs:[2,1,0],items:[['steel-cable',1,3],['sheet-metal',12,20],['cable-stripper',0,3]]},
  {name:'Stazione di ricerca',lv:'LV 0 → 1',status:'Mancano 3',sc:'#F4F6FA',segs:[1,0,0,0],items:[['planks',35,35],['battered-paperback',2,5],['mini-pump',3,3]]},
  {name:'Scorte di crafting',lv:'LISTA PERSONALIZZATA',status:'Mancano 87',sc:'#F4F6FA',segs:[1],items:[['electrical-components',3,4],['battery',5,10],['metal-parts',38,60],['plastic-parts',7,15]]}];
export const col=(h,n)=>h>=n?'#29B6F6':h===0?'#EF5350':'#F4F6FA';
export const segBg=(v)=>v===2?'#1CA3C8':v===1?'linear-gradient(90deg,#1CA3C8 55%,rgba(255,255,255,.16) 55%)':'rgba(255,255,255,.16)';
