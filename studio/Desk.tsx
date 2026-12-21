import {type ComponentType} from 'react';
import {ArrowRightLeft, CircleDot, EyeOff, Pause, Play, Monitor, X, History, Settings2, RotateCcw} from 'lucide-react';
import type {Match} from './main';

type Side = 'home'|'away';
declare global {
    interface Window {
        BroadcastThemes:{PACKAGES:Record<string,{name:string}>};
        liveDesk:{
            durationSec:number; selectPackage(id:string):void;
            toggle(id:string):void; out():void; hideAll():void;
        };
        handleScoreChange(team:Side,delta:number):void;
        toggleTimer():void; setMatchPeriod(key:string):void; setStoppageTime(min:number):void;
        openGoalModal(team:Side):void; openCardModal(type:string):void;
        openSubstitutionModal():void; triggerQuickGraphic(type:string):void;
        removeEvent(id:string):void;
    }
}

export function Desk({match:m,Team}:{match:Match;Team:ComponentType<{name:string;code:string;logo:string}>}){
    const desk=window.liveDesk;
    const clock=window.stateManager.timer.format();
    const team=(side:Side)=><div className={'score-side '+side}>
        <Team name={m[`${side}Name`]} logo={m[`${side}Logo`]} code={m[`${side}Code`]}/>
        <div className="correction">
            <button aria-label={'Decrease '+side+' score'} onClick={()=>window.handleScoreChange(side,-1)}>−</button>
            <strong>{side==='home'?m.homeScore:m.awayScore}</strong>
            <button aria-label={'Increase '+side+' score'} onClick={()=>window.handleScoreChange(side,1)}>+</button>
        </div>
        <button aria-label={`Record ${side} goal`} className="goal" onClick={()=>window.openGoalModal(side)}><CircleDot/> Goal</button>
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
                <button aria-label="Set match clock time" title="Set match clock time" onClick={()=>{
                    const value=prompt('Set match clock to M:SS',clock.display);
                    if(value===null)return;
                    const match=value.trim().match(/^(\d{1,3}):([0-5]\d)$/);
                    if(!match)return alert('Enter minutes and seconds, for example 45:00');
                    window.stateManager.timer.setTime(Number(match[1]),Number(match[2]));
                    window.stateManager.update({timer:window.stateManager.timer.toJSON()});
                }}>{clock.display}</button>
                <button aria-label="Rewind 10 seconds" title="−10 seconds" onClick={()=>window.adjustTimeSeconds(-10)}>−10s</button>
                <button aria-label="Back 1 second" title="−1 second" onClick={()=>window.adjustTimeSeconds(-1)}>−1s</button>
                <button aria-label="Add 1 second" title="+1 second" onClick={()=>window.adjustTimeSeconds(1)}>+1s</button>
                <button aria-label="Add 10 seconds" title="+10 seconds" onClick={()=>window.adjustTimeSeconds(10)}>+10s</button>
                <button aria-label="Reset match clock to this period" title="Reset match clock to this period" onClick={()=>window.resetMatchClock()}><RotateCcw/> Reset</button>
                <button onClick={()=>window.toggleTimer()} title="Space">{clock.isRunning?<><Pause/> Pause</>:<><Play/> Start</>}</button>
            </div>
            {team('away')}
        </div>
        <div className="desk-events">
            <b>Live events</b>
            <button onClick={()=>window.openCardModal('yellow')}><i/> Yellow card</button>
            <button onClick={()=>window.openCardModal('red')}><i className="red-card"/> Red card</button>
            <button onClick={()=>window.openSubstitutionModal()}><ArrowRightLeft/> Substitution</button>
            <button onClick={()=>window.triggerQuickGraphic('var')}><Monitor/> VAR check</button>
            <label>Banner
                <select defaultValue={desk.durationSec} onChange={e=>{desk.durationSec=Number(e.target.value)}}>
                    <option value="0">Manual OUT</option>
                    {[4,6,8,10,15,30].map(n=><option key={n} value={n}>{n} sec</option>)}
                </select>
            </label>
            <label>Package
                <select value={m.packageId} onChange={e=>desk.selectPackage(e.target.value)}>
                    {Object.entries(window.BroadcastThemes.PACKAGES).map(([id,p])=><option key={id} value={id}>{p.name}</option>)}
                </select>
            </label>
            <a href="#settings"><Settings2/> Match setup</a>
        </div>
        <div className="switcher">
            <span role="status">{m.activeGraphic ? [m.activeGraphic.title,m.activeGraphic.player].filter(Boolean).join(' · ') : 'Changes go live immediately'}</span>
            <button disabled={!m.activeGraphic} title="Dismiss live banner" onClick={()=>desk.out()}>OUT <kbd>F10</kbd></button>
            <button className="panic" onClick={()=>desk.hideAll()}><EyeOff/> Hide all</button>
        </div>
        <div className="desk-bottom">
            <article><h3>Live layers <span>Red dot = on air</span></h3>
                <div className="desk-layers">{Object.entries(m.scenes).map(([id,s])=>
                    <button key={id} aria-pressed={s.visible!==false}
                        onClick={()=>desk.toggle(id)}><i className={s.visible!==false?'lit':''}/>{s.label}</button>)}</div>
            </article>
            <article><h3><History/> Timeline <span>{m.events.length} events</span></h3>
                {m.events.length ? <ol>{m.events.map(e=><li key={e.id}><b>{e.minute}′</b>
                    <span>{e.team==='home'?m.homeCode:m.awayCode} · {e.type.replaceAll('_',' ')} · {e.playerIn?e.playerOut+' → '+e.playerIn:e.player||e.description}</span>
                    <button aria-label="Delete timeline entry" onClick={()=>{if(confirm('Delete only the timeline entry? Score and player stats stay unchanged.')) window.removeEvent(e.id)}}><X/></button>
                </li>)}</ol> : <p>Match events appear here.</p>}
            </article>
        </div>
    </div>;
}
