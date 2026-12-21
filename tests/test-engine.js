const assert = require('node:assert/strict');
const { test } = require('node:test');
const State = require('../js/core/state');
const Desk = require('../js/ui/live-desk');
const Renderer = require('../js/modules/overlays');

test('package changes are immediate and reversible, with palette sync', () => {
    const m = new State();
    const desk = new Desk(m);
    desk.selectPackage('compact');
    assert.equal(m.resolveRenderState('scorebug').overlayMode, 'compact_bug');
    assert.equal(m.getScene('scorebug').template, 'score_bug');
    assert.equal(m.resolveRenderState().scenes.stats.themeId, 'championship_tv');
    assert.equal(m.resolveRenderState(null, {theme:'premier_cyan'}).scenes.stats.themeId, 'premier_broadcast');
    m.undo();
    assert.equal(m.resolveRenderState().scenes.scorebug.template, 'score_bug');
    m.updateTheme('championship_tv', {bgColor:'#112233', homeScore:99});
    const obs = new State();
    obs.mergeRemoteState(structuredClone(m.state));
    assert.equal(obs.resolveRenderState('scorebug').bgColor, '#112233');
    assert.equal(obs.resolveRenderState('scorebug').homeScore, m.state.homeScore);
});

test('a live replacement displaces only another layer in the same slot', () => {
    const m = new State();
    const desk = new Desk(m);
    desk.toggle('stats');
    assert.equal(m.resolveRenderState().scenes.lower_third.visible, false);
    assert.equal(m.getScene('scorebug').visible, true);
    desk.toggle('ticker');
    assert.equal(m.resolveRenderState().scenes.stats.visible, false);
    assert.equal(m.resolveRenderState().scenes.ticker.visible, true);
    desk.toggle('ticker');
    assert.equal(m.getScene('ticker').visible, false);
    desk.toggle('lineup');
    desk.toggle('match_card');
    assert.equal(m.getScene('lineup').visible, false);
    assert.equal(m.getScene('match_card').visible, true);
    m.upsertScene('lineup_home', {visible:true, allowOverlap:true, priority:999});
    assert.equal(m.getScene('match_card').visible, true);
    assert.equal(m.resolveRenderState().scenes.lineup_home.priority, 100);
    m.upsertScene('lineup_away', {visible:true, x:50});
    assert.equal(m.getScene('match_card').visible, true);
    m.toggleSceneVisibility('lineup');
    assert.equal(m.getScene('match_card').visible, false);
    assert.equal(m.getScene('lineup_home').visible, true);
});

test('auto-hide starts at playout, survives reconnect and never publishes a stale score', t => {
    t.mock.timers.enable({apis:['Date','setTimeout'],now:100000});
    const m = new State();
    const desk = new Desk(m);
    let sends = 0;
    m.attachSyncClient({sendState(){ sends++; }});
    m.upsertScene('stats',{durationSec:8});
    desk.durationSec = 4;
    desk.toggle('stats');
    desk.publish({type:'goal',team:'home'});
    assert.equal(m.state.activeGraphic.expiresAt,104000);
    assert.equal(m.getScene('stats').expiresAt,108000);
    const saved = structuredClone(m.state);
    const obs = new State();
    t.mock.timers.tick(2000);
    obs.mergeRemoteState(structuredClone(saved),false);
    assert.equal(obs.state.activeGraphic.title,'GOAL!');
    t.mock.timers.tick(2000);
    assert.equal(m.state.activeGraphic,null);
    assert.equal(obs.state.activeGraphic,null);
    assert.equal(obs.getScene('stats').visible,true);
    t.mock.timers.tick(4000);
    assert.equal(m.getScene('stats').visible,false);
    assert.equal(obs.getScene('stats').visible,false);
    obs.mergeRemoteState(saved);
    assert.equal(obs.state.activeGraphic,null);
    assert.equal(obs.getScene('stats').visible,false);
    assert.equal(m.state.homeScore,1);
    assert.equal(sends,3);
    desk.publish({type:'var',title:'VAR'});
    desk.durationSec = 0;
    desk.publish({type:'yellow_card',team:'away'});
    t.mock.timers.tick(8000);
    assert.equal(m.state.activeGraphic.type,'yellow_card');
});

test('the 1080p canvas fits 720p, 1080p, 4K and portrait without stretching',()=>{
    assert.equal(Renderer.fit(1280,720),2/3);
    assert.equal(Renderer.fit(1920,1080),1);
    assert.equal(Renderer.fit(3840,2160),2);
    assert.equal(Renderer.fit(1080,1920),1080/1920);
});

test('Apex styles all layers and changes live event design without replaying the goal', t => {
    t.mock.timers.enable({apis:['Date'], now:100000});
    const m = new State();
    const desk = new Desk(m);
    const slot = {style:{setProperty(){}}, innerHTML:''};
    const renderer = new Renderer({querySelector:()=>slot});
    desk.selectPackage('apex');
    desk.publish({type:'goal',team:'home',player:'A & B',minute:0});
    const draft = m.resolveRenderState();
    assert.equal(m.state.homeScore,1);
    assert.ok(Object.values(draft.scenes).every(scene=>scene.themeId==='apex'));
    assert.match(renderer._buildTemplateForScene('score_bug',draft),/apex-bug/);
    assert.doesNotMatch(renderer._buildTemplateForScene('score_bug',{...draft,showTimer:false}),/apex-time/);
    const program = m.resolveRenderState();
    renderer._renderActiveGraphic(program.activeGraphic,program);
    assert.match(slot.innerHTML,/data-apex="goal"/);
    assert.match(slot.innerHTML,/A &amp; B/);
    assert.match(slot.innerHTML,/0′/);
    desk.selectPackage('individual');
    const restored = m.resolveRenderState();
    renderer._renderActiveGraphic(restored.activeGraphic,restored);
    assert.match(slot.innerHTML,/event-banner-badge/);
    assert.equal(m.state.homeScore,1);
    assert.equal(m.state.events.length,1);
    desk.selectPackage('apex');
    for (const type of ['yellow_card','red_card','sub','owngoal','penalty','var']) {
        desk.publish({type,team:'away',...(type==='sub'?{playerIn:'In <9>',playerOut:'Out 10'}:{})});
        const preview = m.resolveRenderState();
        renderer._renderActiveGraphic(preview.activeGraphic,preview);
        assert.ok(slot.innerHTML.includes(`data-apex="${type}"`));
        if (type==='sub') assert.match(slot.innerHTML,/In &lt;9&gt;.*Out 10/);
    }
});

test('manual score bug design wins over a package, syncs once and survives reload', () => {
    const m = new State(), desk = new Desk(m), obs = new State();
    desk.selectPackage('compact');
    m.update({homeLogo:'Logo/CSE.png', awayLogo:'flag:BAN', centerLogo:'Logo/nwu.png'});
    let sends = 0;
    m.attachSyncClient({sendState(state){ sends++; obs.mergeRemoteState(structuredClone(state)); }});
    m.upsertScene('scorebug', {themeId:'apex'});
    assert.equal(sends,1);
    const output = obs.resolveRenderState();
    assert.equal(output.scenes.scorebug.themeId,'apex');
    assert.equal(output.scenes.scorebug.template,'score_bug');
    assert.equal(output.scenes.stats.themeId,'championship_tv');
    assert.equal(obs.resolveRenderState('scorebug').themePreset,'apex');
    assert.equal(obs.resolveRenderState('scorebug',{theme:'sky_sports_live'}).themePreset,'sky_sports_live');
    const renderer = new Renderer(null);
    for (const layout of ['compact_bug','score_bug']) {
        const html = renderer._buildTemplateForScene(layout,obs.resolveRenderState('scorebug'));
        assert.match(html,/home-wing-media/);
        assert.match(html,/away-wing-media/);
        assert.match(html,/bug-brand/);
        assert.doesNotMatch(renderer._buildTemplateForScene(layout,{showLogos:false,showCenterBadge:false}),/wing-media|bug-brand/);
    }
    assert.match(Renderer.logoSource('flag:BAN'),/^data:image\/svg/);
    assert.equal(Renderer.logoSource('Logo/CSE.png'),'Logo/CSE.png');
    assert.ok(m.undo());
    assert.equal(m.resolveRenderState('scorebug').overlayMode,'compact_bug');
    m.upsertScene('scorebug',{themeId:'premier_broadcast'});
    desk.selectPackage('midnight');
    assert.equal(obs.resolveRenderState('scorebug').themePreset,'uefa_champions');
    desk.selectPackage('individual');
    assert.equal(obs.resolveRenderState('scorebug').themePreset,'premier_broadcast');
});
