import {useLayoutEffect, useRef, useReducer, type ComponentType} from 'react';
import {ArrowRightLeft, CircleDot, EyeOff, Pause, Play, Monitor, X, History, Settings2} from 'lucide-react';
import type {Match} from './main';

type Side = 'home'|'away';
type Output = { render(state:Match, clock:object):void; dispose():void };
declare global {
    interface Window {
        BroadcastThemes:{PACKAGES:Record<string,{name:string}>};
        OverlayRenderer:new(container:HTMLElement, options:{isPreview:boolean})=>Output;
        liveDesk:{
            durationSec:number; selectPackage(id:string):void;
            pending:boolean; layers:Map<string,boolean>; changed:()=>void;
            toggle(id:string):void; take(cut?:boolean):boolean; out():void;
            hideAll():void; clear():void; preview():Match;
        };
        handleScoreChange(team:Side,delta:number):void;
        toggleTimer():void; setMatchPeriod(key:string):void; setStoppageTime(min:number):void;
        openGoalModal(team:Side):void; openCardModal(type:string):void;
        openSubstitutionModal():void; triggerQuickGraphic(type:string):void;
        removeEvent(id:string):void;
    }
}

function Screen({preview,state}:{preview?:boolean;state:Match}){
    const el=useRef<HTMLDivElement>(null);
    const renderer=useRef<Output|null>(null);
    useLayoutEffect(()=>{
        renderer.current=new window.OverlayRenderer(el.current!,{isPreview:true});
        return ()=>renderer.current?.dispose();
    },[]);
    useLayoutEffect(()=>renderer.current?.render(state,window.stateManager.timer.format()),[state]);
    const graphic=state.activeGraphic;
    const count=Object.values(state.scenes).filter(s=>s.visible!==false).length;
    return <section className={preview?'pv':'pg'}>
        <h3><b>{preview?'Preview':'Program'}</b>
            <span>{graphic ? [graphic.title,graphic.player].filter(Boolean).join(' · ') : window.BroadcastThemes.PACKAGES[state.packageId]?.name+' · '+count+(count===1?' layer':' layers')}</span>
            <strong>{state.homeScore} – {state.awayScore}</strong>
        </h3>
        <div className="preview-box"><div ref={el} className="desk-canvas"/></div>
    </section>;
}

export function Desk({match:m,Team}:{match:Match;Team:ComponentType<{name:string;code:string;logo:string}>}){
    const desk=window.liveDesk;
    const [,refresh]=useReducer(n=>n+1,0);
    useLayoutEffect(()=>{
        desk.changed=refresh;
        return ()=>{desk.changed=()=>{};};
    },[desk]);
    const program=window.stateManager.resolveRenderState();
    const preview=desk.preview();
    const clock=window.stateManager.timer.format();
    const team=(side:Side)=><div className={'score-side '+side}>
        <Team name={m[`${side}Name`]} logo={m[`${side}Logo`]} code={m[`${side}Code`]}/>
        <div className="correction">
            <button aria-label={'Decrease '+side+' score'} onClick={()=>window.handleScoreChange(side,-1)}>−</button>
            <strong>{side==='home'?m.homeScore:m.awayScore}</strong>
            <button aria-label={'Increase '+side+' score'} onClick={()=>window.handleScoreChange(side,1)}>+</button>
        </div>
        <button aria-label={`Prepare ${side} goal`} className="goal" onClick={()=>window.openGoalModal(side)}><CircleDot/> Goal</button>
    </div>;
    return <div className="desk">
        <div className="score-strip">
            {team('home')}
            <div className="desk-clock">
                <div><select aria-label="Match period" value={m.timer.period} onChange={e=>window.setMatchPeriod(e.target.value)}>
                    {Object.entries({UPCOMING:'Pre-match','1H':'1st half',HT:'Half time','2H':'2nd half',ET1:'Extra 1',ET_HT:'ET break',ET2:'Extra 2',PENS:'Penalties',FT:'Full time'}).map(([key,label])=><option key={key} value={key}>{label}</option>)}
                </select>
                <select aria-label="Added time" value={m.timer.stoppageMinutes} onChange={e=>window.setStoppageTime(+e.target.value)}>
                    {Array.from({length:Math.min(100,Math.max(11,Number(m.timer.stoppageMinutes||0)+1))},(_,i)=><option key={i} value={i}>+{i}′</option>)}
                </select></div>
                <div><time id="live-timer-text">{clock.display}</time><small id="live-stoppage-text">{clock.stoppageDisplay}</small></div>
                <button onClick={()=>window.toggleTimer()} title="Space">{clock.isRunning?<><Pause/> Pause</>:<><Play/> Start</>}</button>
            </div>
            {team('away')}
        </div>
        <div className="desk-events">
            <b>Prepare event</b>
            <button onClick={()=>window.openCardModal('yellow')}><i/> Yellow card</button>
            <button onClick={()=>window.openCardModal('red')}><i className="red-card"/> Red card</button>
            <button onClick={()=>window.openSubstitutionModal()}><ArrowRightLeft/> Substitution</button>
            <button onClick={()=>window.triggerQuickGraphic('var')}><Monitor/> VAR check</button>
            <label>Banner
                <select value={desk.durationSec} onChange={e=>{desk.durationSec=Number(e.target.value);refresh()}}>
                    <option value="0">Manual OUT</option>
                    {[4,6,8,10,15,30].map(n=><option key={n} value={n}>{n} sec</option>)}
                </select>
            </label>
            <label>Package
                <select value={preview.packageId} onChange={e=>desk.selectPackage(e.target.value)}>
                    {Object.entries(window.BroadcastThemes.PACKAGES).map(([id,p])=><option key={id} value={id}>{p.name}</option>)}
                </select>
            </label>
            <a href="#settings"><Settings2/> Match setup</a>
        </div>
        <div className="screens"><Screen preview state={preview}/><Screen state={program}/></div>
        <div className="switcher">
            <button disabled={!desk.pending} onClick={()=>desk.clear()}>Discard <kbd>Esc</kbd></button>
            <button disabled={!desk.pending} className="take" onClick={()=>desk.take()}>TAKE <kbd>F8</kbd></button>
            <button disabled={!desk.pending} onClick={()=>desk.take(true)}>CUT <kbd>F9</kbd></button>
            <button disabled={!m.activeGraphic} title="Dismiss program banner" onClick={()=>desk.out()}>OUT <kbd>F10</kbd></button>
            <span role="status">{desk.pending?'Changes in preview':'Preview matches program'}</span>
            <button className="panic" onClick={()=>desk.hideAll()}><EyeOff/> Hide all</button>
        </div>
        <div className="desk-bottom">
            <article><h3>Preview layers <span>Red dot = on program</span></h3>
                <div className="desk-layers">{Object.entries(preview.scenes).map(([id,s])=>
                    <button key={id} aria-pressed={s.visible!==false} className={s.visible!==m.scenes[id]?.visible?'queued':''}
                        onClick={()=>desk.toggle(id)}><i className={m.scenes[id]?.visible!==false?'lit':''}/>{s.label}</button>)}</div>
            </article>
            <article><h3><History/> Timeline <span>{m.events.length} events</span></h3>
                {m.events.length ? <ol>{m.events.map(e=><li key={e.id}><b>{e.minute}′</b>
                    <span>{e.team==='home'?m.homeCode:m.awayCode} · {e.type.replaceAll('_',' ')} · {e.playerIn?e.playerOut+' → '+e.playerIn:e.player||e.description}</span>
                    <button aria-label="Delete timeline entry" onClick={()=>{if(confirm('Delete only the timeline entry? Score and player stats stay unchanged.')) window.removeEvent(e.id)}}><X/></button>
                </li>)}</ol> : <p>Events appear here after TAKE or CUT.</p>}
            </article>
        </div>
    </div>;
}
