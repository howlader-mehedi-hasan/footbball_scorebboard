import {Desk} from './Desk';
import {createRoot} from 'react-dom/client';
import {createPortal} from 'react-dom';
import {useEffect, useState} from 'react';
import {Activity, ArrowUpRight, ArrowRight, ChartNoAxesColumn, CirclePlay, Image, Layers, LayoutDashboard, List, Grid2X2, MonitorPlay, Moon, Palette, Settings2, Sun, Undo2, Users, MapPin, Clock3, Radio} from 'lucide-react';

type Stats = Record<'possession'|'shots'|'shotsOnTarget'|'corners'|'fouls', number>;
export type Match = {
    homeName:string; awayName:string; homeLogo:string; awayLogo:string;
    homeCode:string; awayCode:string; homeScore:number; awayScore:number;
    packageId:string; tournamentName:string; matchTitle:string; venue:string;
    stats:{home:Stats; away:Stats};
    scenes:Record<string,{visible:boolean;label:string}>;
    activeGraphic:{title:string;player?:string}|null;
    timer:{period:string;stoppageMinutes:number};
    events:{id:string; minute:number; type:string; player:string; playerIn:string; playerOut:string; description:string; team:string}[];
};
type Clock = {display:string; periodLabel:string; isRunning:boolean; stoppageDisplay:string};
declare global {
    interface Window {
        stateManager:{state:Match; update(patch:object):void; subscribe(fn:(s:Match)=>void):()=>void; timer:{format():Clock; setTime(minutes:number,seconds:number):void; toJSON():object}};
        syncClient:{status:string; onStatusChange(fn:(status:string)=>void):()=>void};
        OverlayRenderer:{logoSource(logo:string):string};
        ControlScenes:{openSingleObsWindow():void};
        adjustTimeSeconds(seconds:number):void; resetMatchClock():void;
        undoLastAction():void;
        setWorkspaceView(view:string):void;
    }
}
const sections = [
    ['dashboard','Dashboard',LayoutDashboard], ['desk','Live desk',Radio],
    ['scenes','Graphics',Layers], ['players','Teams',Users],
    ['branding','Branding',Image], ['themes','Themes',Palette], ['settings','Settings',Settings2]
] as const;
function route() {
    return sections.find(([id])=>location.hash === '#' + id) ?? sections[0];
}
function Team({name,logo,code}:{name:string;logo:string;code:string}) {
    const [failed,setFailed] = useState('');
    const show = logo && logo !== failed;
    return <div className="team"><span>{show ? <img src={window.OverlayRenderer.logoSource(logo)} alt="" onError={()=>setFailed(logo)}/> : code}</span>{name}</div>;
}
function Dashboard({match:m}:{match:Match}) {
    const clock = window.stateManager.timer.format();
    const metrics = {possession:'Possession',shots:'Shots',shotsOnTarget:'On target',corners:'Corners',fouls:'Fouls'};
    return <div className="overview">
        <article className="match-card">
            <div className="competition"><span>{m.tournamentName || 'Football'} · {m.matchTitle || 'Match'}</span>
                <small><MapPin size={14}/>{m.venue || 'Venue unset'}</small></div>
            <div className="pitch">
                <Team name={m.homeName} code={m.homeCode} logo={m.homeLogo}/>
                <div className="result">
                    <small>{clock.periodLabel}</small>
                    <strong>{m.homeScore} <i>–</i> {m.awayScore}</strong>
                    <span className="match-time"><Clock3 size={15}/><time id="overview-clock">{clock.display} {clock.stoppageDisplay}</time>{!clock.isRunning && ' · Stopped'}</span>
                </div>
                <Team name={m.awayName} code={m.awayCode} logo={m.awayLogo}/>
            </div>
            <div className="match-actions"><a href="#players"><Users/> Manage teams</a><a className="primary" href="#desk">Open live desk <ArrowRight/></a></div>
        </article>
        <div className="reports">
            <article><h2><ChartNoAxesColumn/> Match stats</h2>
                <div className="metric"><b>{m.homeCode}</b><b>{m.awayCode}</b></div>
                {(Object.keys(metrics) as (keyof Stats)[]).map(key=>{
                    const h=m.stats?.home?.[key] ?? 0, a=m.stats?.away?.[key] ?? 0;
                    const unit=key==='possession'?'%':'';
                    return <div key={key} className="stat"><div className="metric"><b>{h}{unit}</b>{metrics[key]}<b>{a}{unit}</b></div>
                        <div className="meter"><i style={{width:(h+a ? h/(h+a)*100 : 50)+'%'}}/></div></div>;
                })}
            </article>
            <article><h2><Activity/> Match events <small>{m.events?.length || 0}</small></h2>
                {m.events?.length ? <ol>{m.events.slice(0,6).map(e=><li key={e.id}><b>{e.minute}′</b><div>{e.type.replaceAll('_',' ')} · {e.team==='home'?m.homeCode:m.awayCode}<small>{e.playerIn || e.player || e.description}</small></div></li>)}</ol>
                : <div className="empty"><CirclePlay size={34}/><b>No events yet</b><a href="#desk">Log a match event <ArrowRight/></a></div>}
            </article>
        </div>
    </div>;
}
function Studio(){
    const [[page,title],setPage]=useState(route);
    const [light,setLight]=useState(document.body.classList.contains('ui-light'));
    const [grid,setGrid]=useState(false);
    const [sync,setSync]=useState(window.syncClient.status);
    const [match,setMatch]=useState(window.stateManager.state);
    useEffect(()=>window.syncClient.onStatusChange(setSync),[]);
    useEffect(()=>window.stateManager.subscribe(s=>setMatch({...s})),[]);
    useEffect(()=>{
        function navigate(){setPage(route());window.scrollTo(0,0);}
        window.addEventListener('hashchange',navigate);
        return ()=>window.removeEventListener('hashchange',navigate);
    },[]);
    useEffect(()=>{
        document.title=title+' · ScorePulse Pro';
        for(const [id] of sections) document.getElementById('panel-'+id)?.classList.toggle('hidden',id!==page);
        window.setWorkspaceView(grid && ['themes','scenes'].includes(page)?'grid':'list');
    },[page,grid]);
    function toggleTheme(){
        document.body.classList.toggle('ui-light',!light);
        setLight(!light);
        try { localStorage.setItem('CONTROL_UI_THEME', light?'dark':'light'); } catch {}
    }
    const count=Object.values(match.scenes || {}).filter(s=>s.visible!==false).length;
    return <>
        <nav className="rail" aria-label="Studio">
            <a className="brand" href="#dashboard"><Activity/>ScorePulse <small>PRO</small></a>
            {sections.map(([id,label,Icon])=><a href={'#'+id} key={id} aria-current={id===page?'page':undefined}><Icon/>{label}</a>)}
            <a className="credit" href="https://howlader-mehedi-hasan.github.io/portfoleo/" target="_blank" rel="noreferrer">By Mehedi Hasan <ArrowUpRight/></a>
        </nav>
        <header className="bar">
            <h1>{title}</h1>
            <span role="status" className={'signal '+sync}>{sync==='connected'?'Server connected':sync==='local'?'Local only':sync==='connecting'?'Connecting':'Reconnecting'}</span>
            <span className="active-count">{count} {count===1?'layer':'layers'} on</span>
            {['themes','scenes'].includes(page) && <button aria-label="Grid view" title="Toggle grid view" aria-pressed={grid} onClick={()=>setGrid(!grid)}>{grid?<List/>:<Grid2X2/>}</button>}
            <button title="Undo last action" aria-label="Undo last action" onClick={()=>window.undoLastAction()}><Undo2/></button>
            <button aria-label="Light mode" title="Toggle light mode" aria-pressed={light} onClick={toggleTheme}>{light?<Moon/>:<Sun/>}</button>
            <button onClick={()=>window.ControlScenes.openSingleObsWindow()} aria-label="Open OBS overlay"><MonitorPlay/><span>Open overlay</span><ArrowUpRight/></button>
        </header>
        {page==='desk' && createPortal(<Desk match={match} Team={Team}/>,document.getElementById('desk-root')!)}
        {page==='dashboard' && createPortal(<Dashboard match={match}/>,document.getElementById('panel-dashboard')!)}
    </>;
}
window.addEventListener('load',()=>createRoot(document.getElementById('studio')!).render(<Studio/>));
