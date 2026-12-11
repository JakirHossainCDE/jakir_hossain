import {env} from 'cloudflare:workers'
const respond=(o:any,status=200)=>Response.json(o,{status,headers:{'Cache-Control':'no-store','Access-Control-Allow-Origin':'https://jakirhossaincde.github.io'}})
export async function POST(req:Request){
 if(!req.headers.get('content-type')?.includes('application/json') && !(req.headers.get('origin')==='https://jakirhossaincde.github.io'&&req.headers.get('content-type')?.includes('text/plain')))return respond({},400)
 const body=await req.json() as any
 const db=(env as any).DB,r=Number(new URL(req.url).searchParams.get('round')),q=(s:string,...args:any[])=>db.prepare(s).bind(...args)
 if(!Number.isInteger(r)||r<1||r>100)return respond({},400)
 const now=Date.now(),id=typeof body.id==='string'?body.id:''
 if(body.action==='join'){
 const token=crypto.randomUUID()
 const res=await db.batch([q('INSERT OR IGNORE INTO polls(room,start) VALUES (?,?)',r,now),q('INSERT INTO ballots(id,room) SELECT ?,room FROM polls WHERE room=? AND start+40000>?',token,r,now)])
 return res[1].meta.changes?respond({id:token}):respond({error:'Voting closed.'},409)
 }
 const start=(await q('SELECT start FROM polls WHERE room=?',r).first())?.start||0
 if(body.action==='submit'&&start&&now<start+40000){
 const a=body.answers
 if(!Array.isArray(a)||a.length!==4||!a.every(v=>Number.isInteger(v)&&v>=0&&v<8))return respond({},400)
 await q('UPDATE ballots SET answers=? WHERE room=? AND id=? AND answers IS NULL',JSON.stringify(a),r,id).run()
 }
 const stats=await q('SELECT COUNT(*) AS total,COUNT(answers) AS submitted FROM ballots WHERE room=?',r).first()
 const ended=!!start&&Date.now()>=start+40000
 const mine=id?await q('SELECT answers FROM ballots WHERE room=? AND id=?',r,id).first():null
 const counts=Array.from({length:4},()=>Array(8).fill(0))
 if(ended){
 const rows=await q('SELECT answers,COUNT(*) AS n FROM ballots WHERE room=? AND answers IS NOT NULL GROUP BY answers',r).all()
 for(const row of rows.results)JSON.parse(row.answers).forEach((a:number,i:number)=>counts[i][a]+=row.n)
 }
 return respond({...stats,start,now:Date.now(),ended,counts,me:mine?{submitted:!!mine.answers,answers:mine.answers?JSON.parse(mine.answers):null}:null})
}
