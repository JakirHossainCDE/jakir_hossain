'use client'
import {useState,useEffect,useRef} from 'react'
import {ChevronDown,Maximize2,X,Timer,Trophy,Users,Check,ZoomIn,Leaf} from 'lucide-react'
const opts=['Shrubland','Orchards','Forest','Open forest','Grassland','Savanna','Cropland','Not sure']
const tips=['Woody shrubs grow in uneven clusters.','Low shrubs stand out above the green grass.','Regular rows reveal the planting pattern.','Tilled soil separates the planted trees.']
const blank=[-1,-1,-1,-1]
export default function Game(){
 const [round,R]=useState(1),[host,H]=useState(false),[zoom,Z]=useState(0),[answers,A]=useState(blank),[id,I]=useState(''),[board,B]=useState<any>(null),[clock,C]=useState(0),[busy,W]=useState(false),[err,E]=useState(''),[ready,D]=useState(false)
 const [finished,F]=useState(false);const modal=useRef<HTMLDialogElement>(null),offset=useRef(0),seen=useRef(0)
 const api='/api/game?round='+round,storage='anon-v1-'+round,done=answers.filter(x=>x>=0).length,reveal=!!board?.ended,me=board?.me,submitted=me?.submitted,start=board?.start||0,delay=Math.ceil((start-clock)/1000),left=start?Math.min(40,Math.max(0,40+delay)):40,playing=start>0&&delay<=0&&left>0&&!reveal
 useEffect(()=>{const u=new URL(location.href),n=+(u.searchParams.get('round')||1),r=Number.isInteger(n)&&n>=1&&n<=100?n:1,h=u.searchParams.has('present');R(r);H(h);if(!h)try{I(localStorage.getItem('anon-v1-'+r)||'')}catch{}D(true)},[])
 async function call(action='status',extra:any={}):Promise<any>{
 const before=Date.now(),res=await fetch(api,{signal:typeof AbortSignal.timeout==="function"?AbortSignal.timeout(10000):undefined,method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,id,...extra})})
 if(!res.ok)throw Error((await res.json().catch(()=>null))?.error||"Check your connection and try again.")
 const data=await res.json()
 if(data.now&&data.now>=seen.current){
 seen.current=data.now
 offset.current=data.now-(before+Date.now())/2;C(Date.now()+offset.current)
 B(data)
 if(data.me?.answers)A(data.me.answers)
 }
 return data
 }
 useEffect(()=>{if(!ready||reveal)return;let closed=false,t:any
 async function poll(){try{await call();E('')}catch{E('Reconnecting… Keep this screen open.')}if(!closed)t=setTimeout(poll,1200)}
 poll();const tick=setInterval(()=>C(Date.now()+offset.current),150)
 return()=>{closed=true;clearInterval(tick);clearTimeout(t)}},[ready,id,reveal])
 useEffect(()=>{if(reveal||start&&!host&&!!id){modal.current?.close();window.scrollTo(0,0)}},[reveal,start,id])
 async function act(action:string,extra:any={}){
 W(true);E('')
 try{const data=await call(action,extra)
 if(action==='join'){try{localStorage.setItem(storage,data.id)}catch{}I(data.id);B(null)}
 }catch(e:any){E(e.message||'Could not connect. Please try again.')}finally{W(false)}
 }
 function inspect(i:number){Z(i+1);modal.current?.showModal()}
 function pick(i:number,n:number){if(!playing||submitted||busy)return;const next=answers.slice();next[i]=n;A(next); }
 const palette=['#12694f','#c25319','#60458b','#1879ab','#a48716','#b53569','#4b4f98','#687379']
 if(finished)return <main><section className="form wait"><h2>Thank you for taking part.</h2><p>You can close this window.</p><button className="go" onClick={()=>F(false)}>View results</button></section></main>
 const wait=!!start&&delay>0
 const time=wait?'Starting in '+delay:!start?'40 s':left+' s'
 const status=board?board.total+' joined · '+board.submitted+' submitted':'Connecting…'
 
 return <main>
 <header><div className="brand"><Leaf size={19}/> JAFARA PLAIN <span>LIBYA &amp; TUNISIA</span></div><div className="tools">{host?<label>Round <select aria-label="Round" value={round} onChange={e=>location.href='?present&round='+e.target.value}>{Array.from({length:100},(_,i)=><option key={i}>{i+1}</option>)}</select></label>:<span>{'Round '+round}</span>}<button aria-label="Toggle fullscreen" onClick={()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen?.()}><Maximize2 size={19}/></button></div></header>
 <div className="heading"><h1>{reveal?'How did the audience vote?':!host&&!id?'What land cover do you see?':'What land cover do you see?'}</h1>{!reveal&&<strong className={left<11?'urgent':''}><Timer size={22}/>{time}</strong>}</div>
 {err&&<p role="alert">{err}</p>}
 {reveal?<><div className="summary">{board.submitted} anonymous {board.submitted===1?'vote':'votes'} per photo · Round {round}</div>
 <section className="grid">{board.counts.map((counts:number[],i:number)=>{
 const n=counts.reduce((a,b)=>a+b,0);let at=0
 const parts=counts.map((v,k)=>{const from=at;at+=n?v/n*100:0;return palette[k]+' '+from+'% '+at+'%'}).join(',')
 return <article key={i}><button className="photo" onClick={()=>inspect(i)}><img alt={'Photo '+(i+1)} src={'/Photo'+(i+1)+'.png'}/><b>{i+1}</b><ZoomIn size={19}/></button>
 <div className="distribution"><h3>Photo {i+1}</h3>{n?<><div className="pie" aria-hidden="true" style={{background:'conic-gradient('+parts+')'}}/>{counts.map((v,k)=>v>0?<div className="vote" key={k}><i style={{background:palette[k]}}/>{opts[k]}<b>{+(v/n*100).toFixed(1)}%</b></div>:null)}</>:<p>No votes submitted.</p>}<small>Reference · {opts[i<2?0:1]}</small></div></article>})}</section>
 <div className="actions"><button className="go" onClick={()=>location.href='?'+(host?'present&':'')+'round='+(round%100+1)}>Try Again</button><button className="go" onClick={()=>F(true)}>Done</button></div></>:<div className="layout"><section className="photos">{answers.map((ans,i)=><button className="photo" key={i} onClick={()=>inspect(i)} aria-label={'Enlarge photo '+(i+1)}><img src={'/Photo'+(i+1)+'.png'} alt={'Jafara Plain photo '+(i+1)}/><b>{i+1}</b><ZoomIn size={21}/></button>)}</section>
 {!board?<section className="form">Connecting to round {round}…</section>:!host&&!me?<section className="form wait"><h2>Vote anonymously</h2><p>Choose a land class for each photo, then submit all four answers together.</p><p>{start?'Voting is open. Submit before the timer reaches zero.':'The first person to join starts a shared 40-second countdown.'}</p><button className="go" disabled={busy||!left} onClick={()=>act('join')}>Join anonymously</button></section>
 :!host&&(submitted||!left)?<section className="form wait"><h2>{submitted?'Vote received':'Voting closed'}</h2><p>{submitted?'The four pie charts will appear when the countdown ends.':'Preparing results…'}</p><strong>{status}</strong></section>
 :<section className="form"><div className="intro">{host?'Scan to join round '+round:'Anonymous vote'}{!host&&<><button className="reset" disabled={busy} onClick={()=>A(blank)}>Reset</button><span>{done} / 4</span></>}</div>
 {answers.map((a,i)=><label key={i} className="question">Which land-cover class fits photo {i+1}?<div className={'field '+(a>=0?'picked':'')}><select value={a} disabled={host||busy||!playing} onChange={e=>pick(i,+e.target.value)}><option disabled value={-1}>Select a class</option>{opts.map((o,j)=><option key={o} value={j}>{o}</option>)}</select>{a>=0&&<Check size={19}/>}<ChevronDown size={21}/></div></label>)}
 {host?<div className="host">{<button className="qr" onClick={()=>{Z(0);modal.current?.showModal()}}><img alt="Enlarge QR code" src={'/join'+round+'.png'}/></button>}<div><small><Users size={16}/>{status}</small><strong>{start?'Results in '+left+' s':'40 seconds from the first join'}</strong>{!start&&<a href={'https://jakirhossaincde.github.io/jakir_hossain/q/?round='+round} target="_blank" rel="noopener">Open participant view</a>}</div></div>:<button className="go" disabled={busy||done!==4||!playing} onClick={()=>act('submit',{answers})}>{busy?'Submitting…':'Submit answers'}</button>}
 </section>}</div>}
 <dialog ref={modal} onClick={e=>{if(e.target===modal.current)modal.current.close()}}><button className="close" aria-label="Close" onClick={()=>modal.current?.close()}><X/></button><img src={zoom?'/Photo'+zoom+'.png':'/join'+round+'.png'} alt={zoom?'Photo '+zoom:'Scan to join'}/><p>{zoom?'Photo '+zoom+(reveal?' · '+tips[zoom-1]:''):'Scan to join round '+round}</p></dialog>
 </main>
}
