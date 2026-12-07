import {useEffect, useRef, useState} from "react";
import {getProfilePhoto} from "./profile-photo";
import "./about-ai.css";
import {useLiveSite} from "./live-site";

const defaultNodes = [
  {id:"engineering",label:"Engineering",icon:"⌘",x:22,y:20,title:"Software Engineering",description:"Learning how software works and how ideas become useful technology."},
  {id:"ai",label:"AI",icon:"✧",x:78,y:20,title:"Artificial Intelligence",description:"Exploring intelligent systems with the goal of becoming an AI engineer."},
  {id:"origins",label:"Origins",icon:"◎",x:13,y:52,title:"My Origins",description:"From Myanmar to pursuing higher education in Türkiye."},
  {id:"education",label:"Education",icon:"▤",x:87,y:52,title:"Education",description:"Studying Software Engineering at Istanbul Sabahattin Zaim University."},
  {id:"experiences",label:"Experiences",icon:"◇",x:30,y:82,title:"My Experiences",description:"Growing through personal and academic experiences."},
  {id:"future",label:"Future",icon:"↗",x:70,y:82,title:"Future Ambitions",description:"Continuing to learn, build and explore the possibilities of technology."},
] as const;

export default function AboutConstellation() {
  const {labels}=useLiveSite();
  const field=(key:string,fallback:string,max:number)=> {
    const value=labels["constellation_"+key];
    return typeof value==="string"&&value.trim()?value.trim().slice(0,max):fallback;
  };
  const nodes=defaultNodes.map(n=>({...n,label:field(n.id+"_label",n.label,24),title:field(n.id+"_title",n.title,120),description:field(n.id+"_description",n.description,1000)}));
  const [photo,setPhoto]=useState("/profile-icon.png");
  const [selected,setSelected]=useState<number|null>(null);
  const [running,setRunning]=useState(false);
  const root=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    let active=true;
    const refresh=(force=false)=>{void getProfilePhoto(force).then(url=>{
      if(!active||!url)return;
      const image=new Image();
      image.onload=()=>{if(active)setPhoto(url)};
      image.src=url;
    })};
    refresh();
    let visible=true;
    const sync=()=>setRunning(visible&&document.visibilityState==="visible");
    const onVisibility=()=>{sync();if(document.visibilityState==="visible")refresh()};
    const observer=typeof IntersectionObserver!=="undefined"?new IntersectionObserver(entries=>{
      visible=entries[0]?.isIntersecting??false;sync();
    }):null;
    if(observer&&root.current)observer.observe(root.current);
    sync();
    document.addEventListener("visibilitychange",onVisibility);
    return ()=>{active=false;observer?.disconnect();document.removeEventListener("visibilitychange",onVisibility)};
  },[]);
  const detail=selected===null?null:nodes[selected];
  return <div ref={root} className={"personal-constellation"+(running?" is-running":"")} aria-label="Explore my personal constellation">
    <div className="constellation-stage">
      <svg className="constellation-lines" viewBox="0 0 400 300" preserveAspectRatio="none" aria-hidden="true" focusable="false">
        <ellipse className="constellation-orbit" cx="200" cy="150" rx="117" ry="108"/>
        <ellipse className="constellation-orbit outer" cx="200" cy="150" rx="162" ry="138"/>
        <path className="constellation-edge" d={nodes.map(n=>n.x*4+" "+n.y*3).join("L").replace(/^/,"M")+"Z"} />
        {nodes.map((n,i)=><g key={n.id}><path className={"constellation-edge"+(selected===i?" active":"")} d={`M200 150L${n.x*4} ${n.y*3}`}/><path pathLength="100" className="constellation-signal" style={{animationDelay:`-${i*.73}s`}} d={`M200 150L${n.x*4} ${n.y*3}`}/></g>)}
        {Array.from({length:24},(_,i)=><circle key={i} className="constellation-star" cx={(i*71+19)%390+5} cy={(i*47+13)%290+5} r={i%3===0?1.6:.8} style={{animationDelay:`-${i*.29}s`}}/>)}
      </svg>
      <a className="constellation-center" href="/aboutme" aria-label="Read more about Serazul Hoque" title="About Me">
        <img src={photo} alt="Serazul Hoque" width="88" height="88" decoding="async" referrerPolicy="no-referrer" onError={()=>{if(photo!=="/profile-icon.png")setPhoto("/profile-icon.png")}}/>
      </a>
      {nodes.map((n,i)=><button type="button" key={n.id} className={"constellation-node"+(selected===i?" active":"")} style={{left:n.x+"%",top:n.y+"%"}} aria-pressed={selected===i} aria-controls="constellation-detail" onClick={()=>setSelected(i===selected?null:i)}>
        <span className="constellation-node-icon" aria-hidden="true">{n.icon}</span><span className="constellation-node-label">{n.label}</span>
      </button>)}
    </div>
    <div className="constellation-detail" id="constellation-detail" aria-live="polite">
      <span className="constellation-kicker">{detail?String((selected??0)+1).padStart(2,"0")+" / "+detail.label.toUpperCase():field("kicker","MY UNIVERSE",50)}</span>
      <strong>{detail?.title??field("heading","Connected by curiosity and purpose",120)}</strong>
      <p>{detail?.description??field("description","Select a node to explore, or tap my photograph to visit About Me.",1000)}</p>
    </div>
  </div>;
}

export function AboutTerminal() {
  return <div className="about-ai-terminal"><span aria-hidden="true">›</span><span className="about-ai-terminal-words" aria-hidden="true"><span>Learning.</span><span>Building.</span><span>Exploring AI.</span></span><span className="about-ai-cursor" aria-hidden="true">_</span><span className="about-ai-sr">Learning. Building. Exploring AI.</span></div>;
}
export function AboutTechnologyLabels() {
  return <div className="about-ai-tags" aria-label="Areas of interest"><span>Software Engineering</span><span>Artificial Intelligence</span><span>Technology</span></div>;
}
