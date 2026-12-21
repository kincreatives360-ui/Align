import * as THREE from "three";
import { ease as alignEase, hash as alignHash, mat4 as alignMat4, wrap as alignWrap } from "../../engine/math";
import { alignTemplateDuration, getAlignTemplate } from "./alignShim";
function _slopeMax(e){ let m=1; for(let i=0;i<200;i++){ const a=i/200,b=a+0.005; m=Math.max(m,Math.abs(e(Math.min(1,b))-e(a))/0.005); } return Math.max(1,m); }   /* steepest instant of the easing — the stagger envelope shrinks with it */
// quint-component.js — shared interpreter for Quint motion components.
// Definition (+ brand, format, content) in; rendered WebGL component out. No UI, no storage.
// Imported by the Studio, the main Quint app, and the Consumer tool so the renderer never drifts.
// THREE is injected (createComponent(def, { THREE, ... })) so it uses whatever three the host loads.
//
// UMD: attaches window.QuintComponent for a classic <script src> (Studio + harness over file://),
// and also exports for module/CommonJS consumers (consumer tool, main Quint app build tooling).
// CORE_REV must match the ?v= in arc-studio.html — bump BOTH on every edit. The console log is the
// ground truth for which Core the browser actually loaded (stale-cache debugging).

const MASTER = { primary:[0.25,0,0,1], secondary:[0.34,1.56,0.64,1] };
const ASPECTS = { "1:1":1, "4:6":2/3, "4:5":4/5, "9:16":9/16, "4:3":4/3, "16:9":16/9 };
const FRAME_ASPECTS = [["16:9",16/9],["9:16",9/16],["1:1",1],["4:3",4/3],["3:4",3/4],["4:5",4/5],["5:4",5/4],["2.35:1",2.35]];
const CARD_FILLS = ["#1b1b1d", "#8c8c93", "#f1f1f4"]; // neutral placeholder mattes
const D2R = Math.PI/180;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const lerp=(a,b,t)=>a+(b-a)*t;
const lerp3=(a,b,t)=>[lerp(a[0],b[0],t),lerp(a[1],b[1],t),lerp(a[2],b[2],t)];
const CAM_DIST=11, CAM_FOV=42, CAM_HALF_H=Math.tan(CAM_FOV*Math.PI/360)*CAM_DIST;
const SLIDER_ZOOM=2.85;   // slider cards render this much bigger than their world cardSize so a default 2.4 card fills ~80% of the frame (frame half-height ≈ CAM_HALF_H); keeps the shared 0.2–4 Card-scale slider usable
const REDUCED = (typeof window!=="undefined" && window.matchMedia) ? window.matchMedia("(prefers-reduced-motion: reduce)").matches : false;

function aspectRatio(label){ const f=FRAME_ASPECTS.find(a=>a[0]===label); return f?f[1]:16/9; }
// main-app frame pixel dims (long-edge normalised) + per-format content padding, ported from Quint-v06 getImageRect,
// so the Studio/consumer reframe exactly like the main tool rather than via fixed-FOV vertical extent.
const M_FORMATS = { "16:9":[480,270], "16:10":[480,300], "9:16":[270,480], "1:1":[400,400], "4:3":[480,360], "3:4":[360,480], "4:5":[384,480], "5:4":[480,384], "2.35:1":[480,204] };
function mPad(w,h){ const a=w/h, p=a<0.7?0.22:a<1.2?0.20:0.08; return [w-2*Math.round(w*p), h-2*Math.round(h*p)]; }   // tall (9:16) gets more breathing room so the component isn't oversized on narrow frames
function ringGapOf(L){ return L.ringGap!=null ? L.ringGap : (L.rowGap!=null ? L.rowGap : 1.6); }   // legacy carousel templates store rowGap; orbital-ring stores ringGap; default 1.6 so stacked rows are visibly separated, not collapsed

// rotary: a full drum of flat cards on a radius of ROTARY_R card heights, about one every Gap degrees (ROTARY_GAP_MIN to
// ROTARY_GAP_MAX), rounded so a whole number of cards closes the circle. 45 cards close it at the tightest gap. A card
// takes its next image at the very back, where the front card hides it.
const ROTARY_CARDS=45, ROTARY_R=1.1, ROTARY_GAP_MIN=8, ROTARY_GAP_MAX=40;
function rotaryRadius(ext){ return ext*ROTARY_R; }
function rotaryVertical(dir){ return dir!=="left"&&dir!=="right"; }
function compHalf(d){
  const mAsp=ASPECTS[d.content&&d.content.aspect]||1, cs=(d.params.cardSize&&d.params.cardSize.value)||1;
  const cw=cs*mAsp, ch=cs, lt=d.layout.type;
  if(lt==="ring"){ const stacked=(d.layout.ringLayer?d.layout.ringLayer==="stacked":d.layout.plane==="horizontal"), n=(d.layout.rows>1?(d.layout.rows-1)*ringGapOf(d.layout):0), R=(d.layout.radius||3)+(stacked?0:n), vstack=stacked?n/2:0;
    if(d.layout.plane==="frontal") return {hw:R+cw/2, hh:R+ch/2+vstack};   // frontal: concentric (radial) growth
    return {hw:R+cw/2, hh:ch/2+vstack}; }                                  // horizontal: vertical row stacking
  if(lt==="stack"){ const N=d.layout.count||1; return {hw:cw/2, hh:ch/2}; }
  if(lt==="helix"){ const cols=Math.max(1,d.layout.cols||2), rows=Math.ceil((d.layout.count||1)/cols), vGap=d.layout.gap||1.1, wid=d.layout.width||1.3, colPitch=Math.max(wid, cw+0.02); return {hw:colPitch*(cols-1)/2+cw/2, hh:rows*vGap/2+ch/2}; }   // column pitch floored at card width so columns never overlap (any format / card size)
  if(lt==="ribbon"){ const cols=Math.max(1,d.layout.cols||2), run=d.layout.run||4, R=d.layout.radius||0.9, wid=d.layout.width||1.2; return {hw:wid*(cols-1)/2+cw/2, hh:run/2+R+ch/2}; }
  if(lt==="parallax"){ return {hw:4.5+cw/2, hh:3+ch/2}; }   // fixed bound (independent of spread) so changing spread never rescales the component / card size
  if(lt==="feed"||lt==="portal"||lt==="spool"){ return {hw:CAM_HALF_H*1.78, hh:CAM_HALF_H}; }   // feed and portal fill the frame; their placers divide fitScale back out
  if(lt==="globe"){ return {hw:4.0, hh:4.0}; }   // the outer shape plus its cards, in Globe's scaled units (GU)
  if(lt==="universe"){ return {hw:cw/2*1.9, hh:ch/2*1.4}; }   // the card plus the layers pinned beside, above and below it
  if(lt==="rotary"){ const v=rotaryVertical(d.behaviour&&d.behaviour.direction), R=rotaryRadius(v?ch:cw);   // the stack curls away to the drum's radius above and below the front card
    return v?{hw:cw/2, hh:R}:{hw:R, hh:ch/2}; }
  if(lt==="slider"){ const dcs=(d.params.cardSize&&d.params.cardSize.default)||cs; return {hw:dcs*SLIDER_ZOOM*mAsp/2, hh:dcs*SLIDER_ZOOM/2}; }   // bound = the zoomed default card, so non-16:9 formats fit it correctly; apparent size comes from cardSize×SLIDER_ZOOM vs the camera frustum
  const sl=d.layout.slots||[]; let mx=0,my=0; sl.forEach(p=>{mx=Math.max(mx,Math.abs(p.pos[0])); my=Math.max(my,Math.abs(p.pos[1]));}); return {hw:mx+cw/2, hh:my+ch/2};
}
// fit the component to each format's padded rect (long-edge-normalised, main-tool getImageRect), normalised so
// 16:9 → 1× (authored world size) and capped there so a component never enlarges past its design — it only shrinks
// to fit narrower frames. The camera's fixed vertical FOV already preserves apparent height, so no fmt.h boost is
// applied (that term is the main tool's 2D-pixel compensation and would double-count here, overflowing 4:3/5:4).
function fitFor(d, label){
  const {hw,hh}=compHalf(d), srcW=Math.max(1e-3,hw), srcH=Math.max(1e-3,hh);
  const [rw,rh]=M_FORMATS["16:9"], [rpw,rph]=mPad(rw,rh);
  const designScale=Math.min(rpw/srcW, rph/srcH);
  const f=M_FORMATS[label]||M_FORMATS["16:9"], [pw,ph]=mPad(f[0],f[1]);
  const fillScale=Math.min(pw/srcW, ph/srcH);
  return clamp(Math.min(1, fillScale/designScale), 0.05, 1); }

function bez(b){ const [x1,y1,x2,y2]=b; const cx=3*x1,bx=3*(x2-x1)-cx,ax=1-cx-bx,cy=3*y1,by=3*(y2-y1)-cy,ay=1-cy-by;
  const sx=t=>((ax*t+bx)*t+cx)*t,sy=t=>((ay*t+by)*t+cy)*t,dx=t=>(3*ax*t+2*bx)*t+cx;
  return x=>{let t=x;for(let i=0;i<8;i++){const e=sx(t)-x;if(Math.abs(e)<1e-5)break;const d=dx(t);if(Math.abs(d)<1e-6)break;t-=e/d;}return sy(clamp(t,0,1));}; }

// definition (+ brand + format) → the per-frame state object the placement maths reads
function ringCounts(L){ const rows=Math.max(1,L.rows||1), per=Math.max(1,L.perRow||1), R=L.radius||3, gap=ringGapOf(L), stacked=(L.ringLayer?L.ringLayer==="stacked":L.plane==="horizontal"), out=[]; for(let r=0;r<rows;r++) out.push((L.ringDensity&&!stacked)?Math.max(per,Math.round(per*((R+r*gap)/R))):per); return out; } // cards per ring; density (concentric/frontal only) scales outer rings by radius so spacing stays even
// feed: total cards = strips (fill the fixed axis) x cards-per-strip (fill the scroll axis + wrap buffer). Card size adapts to the format so the grid always fills. Derived from frame format + card aspect + Size.
function feedCountFor(d, formatLabel){
  const f=M_FORMATS[formatLabel]||M_FORMATS["16:9"], fA=f[0]/f[1];
  const aspect=ASPECTS[d.content&&d.content.aspect]||1, vertical=(d.layout.axis!=="horizontal");
  const OVER=1.7, stripsVis=Math.max(1,Math.round((d.params&&d.params.feedCols&&d.params.feedCols.value)||4)), overC=Math.ceil(stripsVis*(OVER-1)/2), strips=stripsVis+2*overC;
  const stripPitch=(vertical?fA:1)/stripsVis, cardCross=stripPitch;   // gap=0 for count (max rows, no rebuild on Gap); OVER matches placeFeed's overscan
  const cardAlong=vertical?cardCross/aspect:cardCross*aspect, alongPitch=cardAlong, alongFull=(vertical?1:fA)*OVER;
  const K=Math.max(1,Math.ceil(alongFull/Math.max(1e-4,alongPitch))+3);
  return Math.max(1,(strips+1)*K);   // +1 strip buffer so a rounding edge never leaves an unfilled column
}
// ── cubic: a box with a live grid of cards on every face ──
// Shape: the Cards aspect (w/h) is the FRONT face; depth = the shorter of the two, so 1:1 is a cube, 9:16 a
// column, 16:9 a slab. Four faces along the scroll axis are conveyor belts (one per row or column); the two cap
// faces are static grids. The belt is measured in CELLS, n per face, each cell mapping to its own face's length,
// so at rest every card fills its face slot to the edge on any shape, and a scrolling card stretches as it
// crosses from a longer face to a shorter one (the Ribbon's bend, over a sharp edge). No body: the cube is only
// its cards, so a gap is open air and the far faces show through it.
function cubicDims(aspect,size){ const A=aspect||1, H=size, W=size*A; return { W, H, D:Math.min(W,H) }; }
function cubicBelt(runs){ const L=runs[0]+runs[1]+runs[2]+runs[3], a=runs[0]/2, b=runs[1]/2;
  const at=p=>{ p=((p%L)+L)%L;   // [u, v, nu, nv]: u along the first axis, v along the second, n the outward normal; front(+v) → right(+u) → back(-v) → left(-u), sharp corners
    if(p<runs[0]) return [-a+p, b, 0, 1]; p-=runs[0];
    if(p<runs[1]) return [a, b-p, 1, 0]; p-=runs[1];
    if(p<runs[2]) return [a-p, -b, 0, -1]; p-=runs[2];
    return [-a, -b+p, -1, 0]; };
  return { L, at, runs }; }
function cubicSpecOf(perFace,A,size,dir){ const n=Math.max(1,Math.round(Math.sqrt(Math.max(1,perFace||1))));
  const {W,H,D}=cubicDims(A||1,size||4.2), vertical=!(dir==="up"||dir==="down");   // vertical = the belts run round the vertical axis (cards travel left/right on the front)
  const runs=vertical?[W,D,W,D]:[H,D,H,D], belt=cubicBelt(runs), C=4*n, fp=runs[0]/n, pre=[0,runs[0],runs[0]+runs[1],runs[0]+runs[1]+runs[2]];
  const cellDist=u=>{ u=((u%C)+C)%C; const j=Math.floor(u/n); return pre[j]+((u-j*n)/n)*runs[j]; };   // cell position → belt distance: each face's n cells span exactly that face
  return { n, W, H, D, vertical, belt, C, fp, cellDist, count:6*n*n, key:[n,W.toFixed(3),H.toFixed(3),D.toFixed(3),vertical?"v":"h"].join("|") }; }
function cubicDirOf(d){ const L=d.layout||{}; return (L.rubic&&(L.perFace||1)>1)?(L.rubicAxis==="columns"?"up":"left"):(L.scrollDir||"left"); }   // Rubic picks the belt axis (rows or columns); otherwise the Surface direction does
function cubicRubicOn(d){ const L=d.layout||{}; return !!L.rubic&&(L.perFace||1)>1; }
function cubicSpec(d){ return cubicSpecOf((d.layout&&d.layout.perFace)||1, cubicRubicOn(d)?1:(ASPECTS[d.content&&d.content.aspect]||1), (d.params&&d.params.cardSize&&d.params.cardSize.value)||4.2, cubicDirOf(d)); }
function cubicCountFor(d){ return cubicSpec(d).count; }
function proceduralCountFor(d, formatLabel){
  const tpl = getAlignTemplate(d.layout && d.layout.templateId);
  if (!tpl) return 0;
  const n = tpl.fixedN ? tpl.n : Math.max(1, Math.round((d.params && d.params.count && d.params.count.value) || d.layout.count || tpl.n || 8));
  if (!tpl.fill) return n;
  const P = {};
  for (const p of tpl.params || []) { if (p && p.key) P[p.key] = p.def ?? 0; }
  if (d.params) {
    for (const [k, obj] of Object.entries(d.params)) {
      if (obj && typeof obj === "object" && "value" in obj) P[k] = obj.value;
    }
  }
  const asp = ASPECTS[d.content && d.content.aspect] || tpl.rawAspect || 1;
  const cardSize = (d.params && d.params.cardSize && d.params.cardSize.value) || 1;
  const h = (tpl.cardH || 0.8) * cardSize;
  const w = h * asp;
  const fA = aspectRatio(formatLabel);
  const fov = tpl.fov || 32;
  const D = 1 / Math.tan((fov * Math.PI) / 360);
  try {
    const res = tpl.fill(P, {
      p: 0,
      n,
      asp: fA,
      w,
      h,
      D,
      vx: fA * 1.45,
      vy: 1.45,
      m: n,
      rnd: (idx, k) => alignHash(idx + 1, k + 7, 1),
      ez: alignEase[P.ease] || alignEase.inOutQuint,
      hold: Number(P.hold ?? 0.45),
    });
    return Math.max(1, Math.min(160, res && res.count ? res.count : n));
  } catch (_) {
    return n;
  }
}

function buildLive(def, brand, formatLabel){
  const d=def, sp=clamp(brand.speed==null?0.5:brand.speed,0,1), durMs=3500-sp*2900;
  const pv=(k,fb=0)=>(d.params[k]&&d.params[k].value!=null)?d.params[k].value:fb;
  return {
    layout:d.layout.type, plane:d.layout.plane, facing:d.layout.facing,
    perRow:d.layout.perRow, rows:d.layout.rows, rowGap:d.layout.rowGap, rowOffset:d.layout.rowOffset, radius:d.layout.radius, scatter:!!(d.layout&&d.layout.scatter),
    ringGap:ringGapOf(d.layout), ringDirAlt:!!d.layout.ringDirAlt, ringSpeedOffset:d.layout.ringSpeedOffset, ringDensity:!!d.layout.ringDensity, ringLayer:d.layout.ringLayer, ringDepth:d.layout.ringDepth,
    parallaxAxis:d.layout.parallaxAxis, spreadX:d.layout.spreadX, spreadY:d.layout.spreadY, parallaxDepth:d.layout.parallaxDepth, spin:pv("spin",0), spinX:pv("spinX",0), spinY:pv("spinY",0), parallaxStep:!!pv("parallaxStep",0), parallaxStagger:pv("parallaxStagger",0), parStepSize:pv("parStepSize",1),
    behaviour:d.behaviour.type, axis:d.behaviour.axis, direction:d.behaviour.direction,
    speed:(d.timing.speed||0)*0.5*(d.layout.plane==="frontal"?0.85:1),
    hold:d.timing.hold, transition:d.timing.transition, stepSize:pv("stepSize",1), continuous:!!pv("continuous"),
    inType:d.animationIn.type, inVariant:d.animationIn.variant||1,
    tilt:{...(d.pose&&d.pose.tilt||{})}, stagger:{...(d.pose&&d.pose.stagger||{})},
    cardSize:pv("cardSize",1),
    cardTilt:{ x:pv("cardTiltX")*D2R, y:pv("cardTiltY")*D2R, z:pv("cardTiltZ")*D2R },
    cardStagger:!!pv("cardStagger"), cardStep:pv("cardStaggerStep")*D2R,
    dispZ:pv("dispZ"), dispY:pv("dispY"), dispSpeed:pv("dispSpeed",1), dispOffset:pv("dispOffset"), waveDepth:pv("waveDepth",0), waveFreq:pv("waveFreq",1), waveSpeed:pv("waveSpeed",1), waveRadial:!!pv("waveRadial"), waveVert:!!pv("waveVert"),
    freeOrbit:(d.layout.type==="physics"||d.layout.type==="hero"||d.layout.type==="portal"||d.layout.type==="rotary")?false:!!pv("freeOrbit"), orbitX:pv("orbitX",0), orbitY:pv("orbitY",1), orbitZ:pv("orbitZ",0), feedOrbit:pv("feedOrbit",0),
    gravity:pv("gravity",0), gravityDir:pv("gravityDir",90), physForce:pv("physForce",0), physSpeed:pv("physSpeed",4), restitution:pv("restitution",0.9), randScale:pv("randScale",0.3), physSpin:pv("physSpin",1)!==0,
    frames:d.layout.frames||1, cutHold:pv("cutHold",0.4), repScale:pv("repScale",0), repScaleAmt:pv("repScaleAmt",0.4), repScaleStep:!!pv("repScaleStep"), repSpinX:pv("repSpinX",0), repSpinY:pv("repSpinY",0), repSpinZ:pv("repSpinZ",0), repSpinStep:!!pv("repSpinStep"), repSpinAngle:pv("repSpinAngle",90),
    foldSides:(d.layout.sides===3?3:2), foldOverlap:pv("foldOverlap",0.5), foldShade:pv("foldShade",0.35),
    portalSpeed:pv("portalSpeed",1), portalStagger:pv("portalStagger",0.5), portalX:pv("portalX",0.5), portalY:pv("portalY",0.5), portalRoam:!!pv("portalRoam",0),   // portal: how fast one image grows from thumbnail to frame, how soon the next one starts, and the anchor point (0-1 across and down the frame) the thumbnails grow from
    spoolIntro:pv("spoolIntro",10), spoolMain:pv("spoolMain",1.75), spoolRun:pv("spoolRun",2.4), spoolRamp:pv("spoolRamp",null), spoolOnce:!!pv("spoolOnce",0), spoolEnd:+pv("spoolEnd",0)?1:0, spoolHoldS:pv("spoolHoldS",2), spoolZoom:+pv("spoolZoom",0)||0, spoolZoomAmt:pv("spoolZoomAmt",0.15),   // End: 0 plays the bank through after the run-up, 1 holds on the last image (Loop rests spoolHoldS seconds, then spools again)
      // spool: cut rate at the start of the run-up and through the play-through (images a second), run-up seconds, the ramp curve between them, and Once
    globeShape:pv("globeShape","globe"), globeArr:pv("globeArr","scatter"), globeSpeed:pv("globeSpeed",30), globeDir:pv("globeDir","right"), globeStep:!!pv("globeStep",0), globeStepSize:pv("globeStepSize",0), globeStepTime:pv("globeStepTime",1.1), globeStepDrift:pv("globeStepDrift",0), globeStepHold:pv("globeStepHold",1.5), globeCount:pv("globeCount",48), globeRows:pv("globeRows",1), globeDepth:pv("globeDepth",50), globeSize:pv("globeSize",100), globeFade:pv("globeFade",0), globeHeroSize:pv("globeHeroSize",100), globeFace:!!+pv("globeFace",1), globeMoment:pv("globeMoment","off"), globeMorph:pv("globeMorph","off"), globeEvery:pv("globeEvery",3.6), globeHold:pv("globeHold",2.4), globeWord:pv("globeWord","S"), globeCards:pv("globeCards","random"), globeFont:pv("globeFont",""),   // globe: see placeGlobe
    uniDir:pv("uniDir","right"), uniStep:!!+pv("uniStep",0), uniSpeed:pv("uniSpeed",30), uniTrans:pv("uniTrans",2), uniHold:pv("uniHold",1.8), uniDrift:pv("uniDrift",25), uniFloat:pv("uniFloat",25), uniHero:pv("uniHero","show")!=="hide", uniOverlap:pv("uniOverlap",40), uniFade:pv("uniFade",30),   // universe: see placeUniverse
    rotarySpeed:pv("rotarySpeed",1), rotaryX:pv("rotaryX",0.5), rotaryY:pv("rotaryY",0.5), rotaryRoam:!!pv("rotaryRoam",0), rotaryGap:pv("rotaryGap",14), rotaryStep:!!pv("rotaryStep",0), rotaryBack:pv("rotaryBack",1), rotaryArc:pv("rotaryArc",1), rotaryFade:pv("rotaryFade",0),   // rotary: cards per second through the front (as a multiple of the reference pace), the point the wheel aims at, roam, degrees between cards
    heroRot:pv("heroRot",1), heroDir:pv("heroDir","left"), heroAxes:pv("heroAxes",""), heroAngle:pv("heroAngle",180), heroPivot:pv("heroPivot",0), heroPush:pv("heroPush",0), heroPushDist:pv("heroPushDist",1.1), heroScale:pv("heroScale",0), heroScaleDir:pv("heroScaleDir","up"), heroScaleAmt:pv("heroScaleAmt",0.3), heroFade:pv("heroFade",0), heroOvershoot:pv("heroOvershoot",0.3), heroBendMode:pv("heroBendMode","h"), heroBendX:pv("heroBendX",0), heroBendY:pv("heroBendY",0), heroOnce:!!pv("heroOnce",0), heroShade:pv("heroShade",0.3),   // hero: one card handing off to the next, every channel moves both the same way   // fold: how early the follower panel starts (0 = one after the other, 1 = both together = a plain flip); shade darkens a panel as it turns edge-on
    cubeMode:(d.layout.mode||"spin"), cubeDir:cubicDirOf(d), rubicLayer:d.layout.rubicLayer||"all", faceImages:!!d.layout.faceImages&&(d.layout.perFace||1)>1, perFace:d.layout.perFace||4, cubeGap:pv("cubeGap",0), rowOffset:pv("rowOffset",0), rowSpeed:pv("rowSpeed",0), scrollSpeed:pv("scrollSpeed",0), microDrift:!!pv("microDrift",0), rubic:!!(d.layout.rubic)&&(d.layout.perFace||1)>1,   // one card per face has no layers to turn   // cubic: whole-cube rotation mode, the belt direction and speed, the edge radius, the idle sway
    posX:pv("posX"), posY:pv("posY"), viewScale:pv("viewScale",1), panX:pv("panX"), panZ:pv("panZ"), panSpeed:pv("panSpeed",1),
    scaleRamp:pv("scaleRamp"), rampFocus:pv("rampFocus")*D2R, rampCycle:pv("rampCycle",0),
    corner:pv("corner",0.1), cardDepth:pv("depth")||null, drift:pv("drift",0), cardBend:pv("cardBend",0), bendAxis:(d.params.bendAxis&&d.params.bendAxis.value)||"auto", bendStatic:!!(d.params.bendStatic&&d.params.bendStatic.value), sliderSpinX:pv("sliderSpinX",0), sliderSpinY:pv("sliderSpinY",0), sliderSpinZ:pv("sliderSpinZ",0),   // stepped-mode drift: bleed a continuous creep into the hold so the pause keeps moving a touch
    stackCount:d.layout.count, gap:d.layout.gap, falloff:d.layout.falloff, slotStagger:pv("slotStagger"),   // slotStagger: cascade the shuffle cycle per card
    cols:d.layout.cols, helixGap:d.layout.gap, helixWidth:d.layout.width, helixTwist:d.layout.twist, helixStep:!!pv("helixStep"), helixStagger:pv("helixStagger"),   // elevator: twisting vertical band; step mode + per-row stagger
    ribCols:d.layout.cols, ribRun:d.layout.run, ribRadius:d.layout.radius, ribGap:d.layout.gap||0, ribStagger:d.layout.stagger, ribTwist:d.layout.twist||0, ribStep:!!pv("ribStep"),   // ribbon: conveyor-belt loop
    sliderAxis:d.layout.axis||"horizontal", sliderStagger:pv("sliderStagger"), sliderDepth:pv("sliderDepth"), sliderRows:d.layout.rows, sliderRowGap:d.layout.rowGap, sliderAlt:!!pv("sliderAlt"),   // slider: cards slide through the frame centre (gap reuses s.gap); stagger offsets exit/enter; depth pushes the centred card toward camera; rows stack on the cross axis, optionally alternating direction
    feedCols:pv("feedCols",4), feedAxis:d.layout.axis||"vertical", feedOffset:pv("feedOffset"), feedVar:pv("feedVar"), feedSpeed:pv("feedSpeed"), feedParallax:pv("feedParallax"), feedStep:!!pv("feedStep"), feedStagger:pv("feedStagger"), feedDrift:pv("feedDrift"),   // feed: scrolling contact-sheet grid
    drop:pv("drop"), fall:pv("fall",2.2), dropTurn:pv("dropTurn",0)*D2R, dropTumble:pv("dropTumble",0)*D2R,
    alignId: d.layout.templateId || null,
    alignParams: d.layout.type === "procedural" ? Object.fromEntries(Object.entries(d.params || {}).map(([k, v]) => [k, v && typeof v === "object" && "value" in v ? v.value : v])) : null,
    aspect:ASPECTS[d.content&&d.content.aspect]||1,
    count: d.layout.type==="procedural" ? proceduralCountFor(d,formatLabel) : d.layout.type==="globe" ? 0 : d.layout.type==="cubic" ? cubicCountFor(d) : d.layout.type==="ring" ? ringCounts(d.layout).reduce((a,b)=>a+b,0) : d.layout.type==="stack" ? d.layout.count : d.layout.type==="slider" ? Math.max(1,(d.layout.count||1)*(d.layout.rows||1)) : d.layout.type==="feed" ? feedCountFor(d,formatLabel) : (d.layout.type==="physics"||d.layout.type==="helix"||d.layout.type==="ribbon"||d.layout.type==="parallax") ? Math.max(1,d.layout.count||1) : (d.layout.type==="repeater"||d.layout.type==="spool") ? 1 : d.layout.type==="fold" ? (d.layout.sides===3?3:2) : (d.layout.type==="hero"||d.layout.type==="universe") ? 2 : d.layout.type==="portal" ? 3 : d.layout.type==="rotary" ? ROTARY_CARDS : (d.layout.slots?d.layout.slots.length:0),
    duration:durMs/1000, distance:1.0, pace:clamp(2250/durMs,0.4,2.5), inDur:clamp(durMs/1000*0.5,0.3,2.0),
    curve:(Array.isArray(brand.curve)?brand.curve:(MASTER[brand.curve]||MASTER.primary)), fitScale:fitFor(d,formatLabel),
  };
}

// default placeholder matte texture (CARD DESIGN STYLE.svg). Hosts override via setContent.
function makeCanvas(){ return (typeof document!=="undefined") ? document.createElement("canvas") : new OffscreenCanvas(1,1); }
function rr(g,x,y,w,h,r){ g.beginPath();g.moveTo(x+r,y);g.arcTo(x+w,y,x+w,y+h,r);g.arcTo(x+w,y+h,x,y+h,r);g.arcTo(x,y+h,x,y,r);g.arcTo(x,y,x+w,y,r);g.closePath(); }
// Feed corner mask: UNIFORM absolute radius — r = corner * min(W,H)/2 — applied equally to all
// four corners, exactly as solidCanvas/imageMatte do for every other component. corner=1 gives a
// stadium (straight long edges, semicircular ends) and a circle on a square card. The old per-axis
// (rx,ry) version resolved the radius separately on each axis, which is the ellipse formula — that
// was the oval bug. Drawn with an ANTIALIASED fill (arcTo, no clip) so the mask edge carries real
// coverage rather than a 1-bit step.
const _cornerMemo=new Map();   /* every Feed card of a given shape asks for the same corner mask — one canvas per (aspect, corner), so the cards share one alphaMap texture */
function feedCornerCanvas(ar, corner){
  const _k=Math.round(ar*1000)+"|"+Math.round(clamp(corner,0,1)*1000); const _hit=_cornerMemo.get(_k); if(_hit)return _hit;
  const H=512, W=Math.max(200,Math.round(H*ar)), c=makeCanvas(); c.width=W; c.height=H; const g=c.getContext("2d");
  const r=clamp(corner,0,1)*0.5*Math.min(W,H);
  g.fillStyle="#ffffff"; g.beginPath();
  if(r<=0.5){ g.rect(0,0,W,H); }
  else { g.moveTo(r,0); g.arcTo(W,0,W,H,r); g.arcTo(W,H,0,H,r); g.arcTo(0,H,0,0,r); g.arcTo(0,0,W,0,r); g.closePath(); }
  g.fill(); if(_cornerMemo.size>256)_cornerMemo.clear(); _cornerMemo.set(_k,c); return c; }
const _solidMemo=new Map();   /* one back-face canvas per (colour, aspect, corner), not one per card */
function solidCanvas(color, ar, corner){
  const _k=(typeof color==="string"?color:JSON.stringify(color))+"|"+Math.round(ar*1000)+"|"+Math.round(clamp(corner,0,1)*1000); const _hit=_solidMemo.get(_k); if(_hit)return _hit;
  const H=512, W=Math.max(200,Math.round(H*ar)), m=0;
  const c=makeCanvas(); c.width=W; c.height=H; const g=c.getContext("2d");
  const r=clamp(corner,0,1)*0.5*Math.min(W-m*2,H-m*2);
  let fill=color;
  if(color && typeof color==="object" && color.g){   // 2-point gradient {g,c1,c2,ang}: build a CanvasGradient edge-to-edge along the angle (mirrors the studio's canvasFill)
    const a=(color.ang||0)*Math.PI/180, dx=Math.sin(a), dy=-Math.cos(a), cx=W/2, cy=H/2, hl=(Math.abs(dx)*W+Math.abs(dy)*H)/2;
    const lg=g.createLinearGradient(cx-dx*hl,cy-dy*hl,cx+dx*hl,cy+dy*hl); lg.addColorStop(0,color.c1||"#ffffff"); lg.addColorStop(1,color.c2||"#000000"); fill=lg;
  }
  g.fillStyle=fill; rr(g,m,m,W-m*2,H-m*2,r); g.fill();
  if(_solidMemo.size>64)_solidMemo.clear(); _solidMemo.set(_k,c); return c;
}
function placeholderCanvas(ci, ar, corner, light){
  // Premium empty state: the card CONTRASTS the frame. Light frames carry a dark grey card with a
  // light lockup; dark frames (the default) a light card with a dark lockup. Uniform across slots —
  // ci is kept for signature compatibility. The lockup is the brand SVG (wordmark path + cross
  // rects) drawn synchronously via Path2D, tinted per theme.
  const H=512, W=Math.max(200,Math.round(H*ar));
  const c=makeCanvas(); c.width=W; c.height=H; const g=c.getContext("2d");
  const card=light?"#2C2C31":"#F2F2F4", ink=light?"#ECECEF":"#1E1E1E";
  const r=clamp(corner,0,1)*0.5*Math.min(W,H);
  g.fillStyle=card; rr(g,0,0,W,H,r); g.fill();
  try{
    const LW=1256, LH=201;   // lockup viewBox
    const k=Math.min(W*0.60/LW, H*0.22/LH);   // fit ~60% of the card width, capped by height
    g.save(); g.translate((W-LW*k)/2,(H-LH*k)/2); g.scale(k,k); g.fillStyle=ink;
    g.fill(_lockupPath());
    _LOCKUP_RECTS.forEach(rc=>{ g.save(); if(rc.rot){ g.translate(rc.x,rc.y); g.rotate(Math.PI/2); g.translate(-rc.x,-rc.y); } rr(g,rc.x,rc.y,rc.w,rc.h,rc.rx); g.fill(); g.restore(); });
    g.restore();
  }catch(_){ /* Path2D missing (ancient browser): plain card, no lockup */ }
  return c;
}
const _LOCKUP_D="M307.062 58.2739C306.082 49.5725 302.038 42.832 294.93 38.0524C287.821 33.2116 278.875 30.7911 268.09 30.7911C260.369 30.7911 253.69 32.0167 248.053 34.4677C242.415 36.8575 238.034 40.1665 234.909 44.3946C231.845 48.5615 230.313 53.3104 230.313 58.6415C230.313 63.1148 231.355 66.9752 233.438 70.2229C235.583 73.4706 238.371 76.1974 241.802 78.4034C245.295 80.5481 249.033 82.3558 253.016 83.8264C256.999 85.2358 260.829 86.4 264.506 87.3192L282.889 92.0988C288.894 93.5695 295.052 95.561 301.364 98.0733C307.675 100.586 313.527 103.895 318.92 108C324.312 112.106 328.663 117.192 331.972 123.258C335.342 129.325 337.027 136.586 337.027 145.042C337.027 155.704 334.269 165.172 328.754 173.444C323.301 181.717 315.365 188.243 304.948 193.022C294.593 197.802 282.061 200.192 267.355 200.192C253.261 200.192 241.067 197.955 230.772 193.482C220.478 189.008 212.42 182.666 206.599 174.455C200.777 166.183 197.56 156.378 196.948 145.042H225.441C225.993 151.844 228.199 157.512 232.059 162.047C235.981 166.52 240.975 169.859 247.042 172.065C253.169 174.21 259.879 175.282 267.171 175.282C275.198 175.282 282.337 174.026 288.587 171.514C294.899 168.94 299.862 165.386 303.478 160.852C307.093 156.256 308.901 150.894 308.901 144.766C308.901 139.19 307.308 134.625 304.121 131.071C300.996 127.517 296.737 124.576 291.345 122.247C286.014 119.919 279.978 117.866 273.237 116.089L250.994 110.022C235.92 105.917 223.971 99.881 215.147 91.915C206.384 83.949 202.003 73.4093 202.003 60.296C202.003 49.45 204.944 39.9827 210.827 31.8941C216.709 23.8055 224.675 17.5246 234.725 13.0514C244.774 8.5169 256.111 6.24964 268.734 6.24964C281.479 6.24964 292.724 8.48626 302.467 12.9595C312.271 17.4327 319.992 23.5911 325.629 31.4345C331.267 39.2167 334.208 48.1631 334.453 58.2739H307.062ZM445.253 138.516V55.8841H472.828V197.066H445.804V172.617H444.334C441.086 180.154 435.878 186.435 428.708 191.46C421.6 196.423 412.745 198.905 402.144 198.905C393.075 198.905 385.048 196.913 378.063 192.93C371.138 188.886 365.685 182.911 361.702 175.007C357.78 167.102 355.819 157.328 355.819 145.686V55.8841H383.302V142.377C383.302 151.997 385.967 159.657 391.298 165.356C396.63 171.054 403.554 173.904 412.071 173.904C417.219 173.904 422.335 172.617 427.421 170.043C432.569 167.47 436.827 163.578 440.198 158.37C443.629 153.161 445.314 146.543 445.253 138.516ZM496.813 197.066V55.8841H523.377V78.3115H524.847C527.421 70.7131 531.955 64.7386 538.451 60.3879C545.007 55.976 552.422 53.77 560.694 53.77C562.41 53.77 564.432 53.8313 566.761 53.9538C569.151 54.0764 571.019 54.2296 572.368 54.4134V80.7013C571.265 80.3949 569.304 80.0579 566.485 79.6902C563.666 79.2613 560.847 79.0468 558.029 79.0468C551.533 79.0468 545.743 80.4255 540.657 83.183C535.632 85.8792 531.649 89.6477 528.708 94.4886C525.766 99.2682 524.296 104.722 524.296 110.85V197.066H496.813ZM658.741 55.8841V77.9438H578.958V55.8841H658.741ZM600.834 197.066V39.5231C600.834 30.6992 602.764 23.3766 606.625 17.5553C610.485 11.6727 615.602 7.29135 621.974 4.41134C628.347 1.47003 635.272 -0.000622281 642.747 -0.000622281C648.262 -0.000622281 652.981 0.458959 656.902 1.37812C660.824 2.236 663.735 3.0326 665.634 3.76792L659.2 26.0115C657.913 25.6438 656.259 25.2149 654.237 24.7247C652.215 24.1732 649.764 23.8974 646.884 23.8974C640.204 23.8974 635.425 25.5519 632.545 28.8609C629.726 32.1698 628.317 36.9495 628.317 43.1997V197.066H600.834ZM710.944 200.192C701.998 200.192 693.909 198.537 686.678 195.228C679.448 191.858 673.718 186.986 669.49 180.614C665.323 174.241 663.24 166.428 663.24 157.175C663.24 149.209 664.772 142.652 667.836 137.505C670.9 132.358 675.036 128.283 680.244 125.28C685.453 122.278 691.274 120.011 697.708 118.479C704.142 116.947 710.699 115.782 717.378 114.986C725.834 114.005 732.697 113.209 737.967 112.596C743.237 111.922 747.067 110.85 749.457 109.379C751.847 107.908 753.041 105.518 753.041 102.21V101.566C753.041 93.5388 750.774 87.3192 746.24 82.9072C741.766 78.4953 735.087 76.2893 726.202 76.2893C716.949 76.2893 709.657 78.3421 704.326 82.4477C699.056 86.492 695.41 90.9958 693.388 95.9593L667.56 90.0767C670.624 81.4979 675.097 74.5736 680.98 69.3037C686.924 63.9726 693.756 60.1122 701.477 57.7224C709.198 55.2713 717.317 54.0458 725.834 54.0458C731.472 54.0458 737.446 54.7198 743.758 56.0679C750.131 57.3547 756.075 59.7445 761.59 63.2373C767.166 66.7301 771.731 71.7242 775.285 78.2196C778.839 84.6536 780.616 93.018 780.616 103.313V197.066H753.777V177.764H752.674C750.897 181.318 748.231 184.811 744.677 188.243C741.123 191.674 736.558 194.523 730.982 196.791C725.405 199.058 718.726 200.192 710.944 200.192ZM716.919 178.132C724.517 178.132 731.012 176.631 736.405 173.628C741.858 170.625 745.995 166.704 748.813 161.863C751.693 156.961 753.133 151.721 753.133 146.145V127.946C752.153 128.926 750.253 129.845 747.435 130.703C744.677 131.5 741.521 132.205 737.967 132.817C734.413 133.369 730.951 133.89 727.581 134.38C724.211 134.809 721.392 135.177 719.125 135.483C713.793 136.157 708.922 137.291 704.51 138.884C700.159 140.477 696.667 142.775 694.032 145.778C691.458 148.719 690.171 152.641 690.171 157.543C690.171 164.344 692.684 169.492 697.708 172.985C702.733 176.416 709.136 178.132 716.919 178.132ZM863.749 199.916C850.084 199.916 838.319 196.821 828.454 190.632C818.649 184.382 811.112 175.773 805.842 164.804C800.572 153.835 797.938 141.274 797.938 127.119C797.938 112.78 800.634 100.126 806.026 89.1575C811.418 78.1276 819.017 69.5182 828.821 63.3292C838.626 57.1402 850.176 54.0458 863.473 54.0458C874.197 54.0458 883.756 56.0373 892.151 60.0203C900.546 63.942 907.317 69.4569 912.464 76.5651C917.673 83.6732 920.767 91.9762 921.748 101.474H895C893.53 94.8563 890.16 89.1575 884.89 84.3779C879.681 79.5983 872.696 77.2085 863.933 77.2085C856.273 77.2085 849.563 79.2306 843.803 83.2749C838.105 87.2579 833.662 92.9567 830.476 100.371C827.289 107.724 825.696 116.426 825.696 126.475C825.696 136.77 827.259 145.655 830.384 153.131C833.509 160.607 837.921 166.397 843.62 170.503C849.38 174.608 856.151 176.661 863.933 176.661C869.141 176.661 873.86 175.711 878.088 173.812C882.377 171.851 885.962 169.063 888.842 165.447C891.783 161.832 893.836 157.481 895 152.395H921.748C920.767 161.526 917.795 169.676 912.832 176.845C907.869 184.014 901.22 189.652 892.886 193.757C884.614 197.863 874.902 199.916 863.749 199.916ZM999.044 199.916C985.134 199.916 973.155 196.944 963.105 191C953.117 184.995 945.396 176.569 939.943 165.723C934.55 154.816 931.854 142.04 931.854 127.394C931.854 112.933 934.55 100.187 939.943 89.1575C945.396 78.1276 952.995 69.5182 962.738 63.3292C972.542 57.1402 984.001 54.0458 997.114 54.0458C1005.08 54.0458 1012.8 55.3632 1020.28 57.9981C1027.75 60.633 1034.46 64.7692 1040.41 70.4067C1046.35 76.0442 1051.04 83.3668 1054.47 92.3746C1057.9 101.321 1059.62 112.198 1059.62 125.005V134.748H947.388V114.159H1032.69C1032.69 106.928 1031.21 100.524 1028.27 94.9482C1025.33 89.3107 1021.2 84.8681 1015.86 81.6204C1010.6 78.3727 1004.41 76.7489 997.298 76.7489C989.577 76.7489 982.837 78.6485 977.077 82.4477C971.378 86.1856 966.966 91.0877 963.841 97.1542C960.777 103.159 959.245 109.685 959.245 116.732V132.817C959.245 142.254 960.899 150.281 964.208 156.899C967.579 163.517 972.266 168.573 978.271 172.065C984.277 175.497 991.293 177.213 999.32 177.213C1004.53 177.213 1009.28 176.477 1013.57 175.007C1017.86 173.475 1021.56 171.207 1024.69 168.205C1027.81 165.202 1030.2 161.495 1031.86 157.083L1057.87 161.771C1055.79 169.43 1052.05 176.14 1046.66 181.9C1041.33 187.599 1034.62 192.042 1026.53 195.228C1018.5 198.353 1009.34 199.916 999.044 199.916Z";
let _lockupP2D=null; function _lockupPath(){ return _lockupP2D||(_lockupP2D=new Path2D(_LOCKUP_D)); }
const _LOCKUP_RECTS=[
  {x:1091.13,y:25.0664,w:13.1639,h:23.4024,rx:2.98064},
  {x:1091.13,y:61.6328,w:13.1639,h:23.4024,rx:2.98064},
  {x:1127.7,y:48.4688,w:13.1638,h:23.4024,rx:2.98064,rot:1},
  {x:1091.13,y:48.4688,w:13.1639,h:23.4024,rx:2.98064,rot:1}
];

function createComponent(def, opts={}){
  const THREE = opts.THREE || (typeof window!=="undefined" && window.THREE);
  if(!THREE) throw new Error("quint-component: THREE must be injected (createComponent(def,{THREE}))");
  let definition=def, brand=opts.brand||{curve:"primary",speed:0.5}, format=opts.format||"16:9";
  let contentFn=opts.content||null; let lightBgFn=opts.lightBg||null;   // ()=>bool: frame bg is light — themes the placeholder cards // (ci, aspectRatio, corner) -> canvas|image|texture  [front face]
  let backContentFn=opts.backContent||null; // back-face content; defaults to mirroring the front
  let backColor=opts.backColor||null;        // solid back-face colour (overrides backContent)
  let gradCfg={on:false,opacity:0.5, ...(opts.gradient||{})}; // vertical shading baked into each card texture
  let s=buildLive(definition,brand,format);

  const scene=new THREE.Scene();
  const camera=new THREE.PerspectiveCamera(CAM_FOV,1,0.1,100); camera.position.set(0,0,CAM_DIST); camera.lookAt(0,0,0);
  const renderer=new THREE.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:!!opts.preserveDrawingBuffer});
  const _PR_CAP=(typeof navigator!=="undefined"&&/apple/i.test(navigator.vendor||"")&&!/CriOS|FxiOS|Chrome/i.test(navigator.userAgent||""))?2:3;   /* Safari composites the canvas on CPU — the 3x supersample pinned its Graphics and Media process (131% CPU) and dropped frames; 2x there, full 3x everywhere else */
  const _prMax=(opts.maxPixelRatio>0)?Math.min(_PR_CAP,opts.maxPixelRatio):_PR_CAP;   /* hosts cap small surfaces (bento cells at 2x): the 1.5x supersample is for the main frame's card corners, and a 760px cell at 3x is a 2280x1290 buffer per cell */
  renderer.setPixelRatio(Math.min((typeof window!=="undefined"?window.devicePixelRatio:1)*1.5,_prMax));   // 1.5x supersample above native so the alpha-cutout card corners resolve smoother (fewer MSAA steps)
  const outer=new THREE.Group(); scene.add(outer);
  const inner=new THREE.Group(); outer.add(inner);
  const geo=new THREE.PlaneGeometry(1,1);
  const _eF=new THREE.Euler(), _eT=new THREE.Euler(), _qT=new THREE.Quaternion(), _vT=new THREE.Vector3();
  const _vX=new THREE.Vector3(1,0,0), _vY=new THREE.Vector3(0,1,0);   // fixed axes for the cubic layer turns
  let cards=[],meta=[],bN=0,bKey="",bTexKey="", bCubeDir="", bCubeKey="";
  let inStart=0,inActive=false,behStart=0, inTypeO=null,inVariantO=null, outStart=0,outActive=false, outType="Fade",outVariant=1,outDur=0.6, easeFn=bez(s.curve), easeSlope=_slopeMax(bez(s.curve)), lastBz=JSON.stringify(s.curve);
  let drag=null,manual=0,manualV=0,auto=0, behClock=0,_lastFrameT=0, raf=0, mountEl=null, paused=false, exportDriving=false;
  let poseDrag=false, onPoseCb=null; let _pickI=null,_pickRay=null,_pickV=null,_pickV3=null,_pickObjs=null;   // card picking (drop-target raycast + highlight)
  // // when poseDrag on, canvas drag reports deltas instead of spinning
  let repIdx=-1, bScatter=false; // image-repeater: index of the frame currently shown; bScatter: last-built ring scatter state
  let loopCap=null;   // optional ceiling (seconds) on the stretched seamless loop — the host wires this to its Duration control
  let timeScale=1; // global clock multiplier; the seamless-loop export sets it so loopPeriod() fits the chosen duration
  let centerMesh=null, centerTex=null; // embedded layer: a host-supplied billboard at the geometry centre, depth-occluded by the orbiting cards
  const _liveTexUp=(m)=>{ const t=m&&m.material&&m.material.map; if(!t)return; const im=t.image; if(im&&im.__rev!==undefined){ if(t.__seenRev!==im.__rev){ t.__seenRev=im.__rev; t.needsUpdate=true; } } else t.needsUpdate=true; };   /* live texture upload gate: hosts stamp their clip canvas with __rev on each re-bake; unconditional per-render uploads of every live card choked Safari. Un-stamped canvases keep the old every-render path */
  let onRenderCb=null;   /* host hook, called right after every live render — the studio's glass pass composites in it so it always sees THIS frame, not whichever the racing loop last caught */
  let liveFn=opts.isLive||null; function isLiveCard(ci){ return liveFn?!!liveFn(ci):false; } // live cards (video): host redraws their canvas each frame, Core just flags needsUpdate

  function disposeCards(){ _liveTexCache.forEach(t=>{ try{ t.dispose(); }catch(_){} }); _liveTexCache.clear(); _texShare.forEach(e=>{ Object.keys(e).forEach(k=>{ if(e[k])try{ e[k].dispose(); }catch(_){} }); }); _texShare.clear(); phys=null; cards.forEach(m=>{ const b=m.userData.back; if(b){ if(b.material.map)b.material.map.dispose(); b.material.dispose(); if(b.geometry&&b.geometry!==m.geometry&&b.geometry!==geo)b.geometry.dispose(); m.remove(b); } if(m.material.map)m.material.map.dispose(); m.material.dispose(); if(m.geometry&&m.geometry!==geo)m.geometry.dispose(); inner.remove(m);}); cards=[];meta=[]; }
  const RIB_SEG=18, CUBIC_SEG=48;   // cubic belt cards carry more segments: a card crossing a sharp edge creases within one segment, so finer segments keep the corner tight // ribbon cards are subdivided along their length so they can bend around the belt folds
  /* a bento cell narrower than its preset format (a 0.37 column takes 9:16): Solar fits that preset, so its hero and layers spilled off the sides. Shrink by how much narrower the real frame is (Peter, 25 Nov 2026) */
  function uNarrow(){ if(!definition||!definition.layout||definition.layout.type!=="universe")return 1; const f=M_FORMATS[format]||M_FORMATS["16:9"]; return Math.min(1,(camera.aspect||1)/(f[0]/f[1])); }
  function texFromSrc(src){ if(src && src.isTexture) return src; const t=new THREE.CanvasTexture(src); t.minFilter=THREE.LinearMipmapLinearFilter; t.generateMipmaps=true; t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());   /* mipmapped: a big picture on a small card (a bento cell) sampled one texel in many and broke up into jagged, shimmering detail (Peter, 25 Nov 2026) */
    return t; }
  const _liveTexCache=new Map();   /* clip canvas → ONE shared CanvasTexture across every card face showing it: a bake uploads once total (the __rev gate dedupes), not once per face — Safari's CPU-side texImage2D made per-face uploads the video-preview bottleneck, scaling with card count */
  function liveTex(src){ if(!src||src.isTexture)return texFromSrc(src); let t=_liveTexCache.get(src); if(!t){ t=texFromSrc(src); t.__shared=true; _liveTexCache.set(src,t); } return t; } // no mipmaps: the mip chain averages the cutout edge with the transparent margin → halo at grazing angles
  /* static textures are SHARED too: one GPU texture per (source canvas, face) across every card showing it.
     A 9-column Feed puts ~8 images on ~180 cards; a CanvasTexture per card uploaded the same pixels 360
     times a pass (1-2 GB per bento cell — the crashes, and the 6 s "Loading…"). Hosts memoise their mattes
     so equal content arrives as the same canvas object, and this map turns that into one upload. _shareGen
     retires every entry when the baked-in gradient changes; sweepTex() frees what no card references. */
  const _texShare=new Map(); let _shareGen=0;
  function sharedTex(src,ar,corner,which){ if(!src)return null; if(src.isTexture)return src; let e=_texShare.get(src); if(!e){ e={}; _texShare.set(src,e); }
    const k=(which==="alpha")?"a":((which==="back"?"b":"f")+_shareGen);
    if(!e[k]){ e[k]=texFromSrc(k==="a"?src:applyGradient(src,ar,corner,which)); e[k].__shared=true; } return e[k]; }
  function sweepTex(keep){ const used=new Set(keep||[]); cards.forEach(m=>{ const mt=m.material; if(mt.map)used.add(mt.map); if(mt.alphaMap)used.add(mt.alphaMap); const b=m.userData.back; if(b){ if(b.material.map)used.add(b.material.map); if(b.material.alphaMap)used.add(b.material.alphaMap); } });
    _texShare.forEach((e,src)=>{ let left=0; Object.keys(e).forEach(k=>{ const t=e[k]; if(!t)return; if(used.has(t))left++; else { try{ t.dispose(); }catch(_){} delete e[k]; } }); if(!left)_texShare.delete(src); }); }
  function tuneEdge(mat,src){ const soft=!!(src&&src._softEdge); if(mat._soft===soft)return; mat._soft=soft;
    mat.transparent=soft; mat.alphaTest=soft?0.02:0.5; mat.alphaToCoverage=!soft; mat.depthWrite=true; mat.needsUpdate=true; }   // cut-out/contained mattes BLEND their soft alpha edge (alphaTest+A2C staircases a silhouette); full-bleed cards keep the crisp cutout path
  function frontSrc(ci,ar,corner){ return contentFn ? contentFn(ci,ar,corner) : placeholderCanvas(ci,ar,corner,lightBgFn?!!lightBgFn():false); }
  function backSrc(ci,ar,corner){
    if(backContentFn){ const r=backContentFn(ci,ar,corner); if(r) return r; }   // per-card back wins (e.g. see-through logo cards); null falls through to the global colour
    if(backColor) return solidCanvas(backColor,ar,corner);
    return frontSrc(ci,ar,corner); // default: same image on both faces
  }
  // bake the vertical shading straight into the card texture (opaque black at the bottom → clear at the top), so there's no separate transparent overlay
  function applyGradient(src, ar, corner, which){ const side=gradCfg.side||"both"; const _gop=(which==="back"&&gradCfg.opacityBack!=null)?gradCfg.opacityBack:gradCfg.opacity;   /* optional opacityBack: shade the two faces at different strengths */
    if(!gradCfg.on || !(_gop>0) || (src&&src.isTexture) || (src&&src._noGrad) || (which&&side!=="both"&&side!==which)) return src;
    const W=src.width||src.naturalWidth||Math.max(200,Math.round(512*ar)), H=src.height||src.naturalHeight||512;
    const c=makeCanvas(); c.width=W; c.height=H; const g=c.getContext("2d"); g.drawImage(src,0,0,W,H);
    const grd=g.createLinearGradient(0,H,0,0); grd.addColorStop(0,"rgba(0,0,0,"+clamp(_gop,0,1)+")"); grd.addColorStop(1,"rgba(0,0,0,0)");
    // source-atop: the shade lands only where the card actually HAS pixels. On a full-bleed photo
    // that's the whole rounded rect (identical to the old clip+fill); on a cut-out it follows the
    // subject's silhouette instead of painting a rectangle across the transparent space.
    g.globalCompositeOperation="source-atop";
    g.fillStyle=grd; g.fillRect(0,0,W,H); g.globalCompositeOperation="source-over"; return c; }
  let _feedTexGen=0;
  // Picture per face (Peter, 2026-09-22): every card on face f shows image f in full, the way a puzzle cube's face is one colour; a card keeps its picture when a layer turns.
  function cubicCardSrc(i,ar,corner){ const d=meta[i]; return frontSrc(d.face||0,ar,corner); }
  function retexture(){ _feedTexGen++; const ar=s.aspect||1, corner=s.corner==null?0.1:s.corner;
    const feed=(definition.layout.type==="feed"), fold=(definition.layout.type==="fold"), hero=(definition.layout.type==="hero"), portal=(definition.layout.type==="portal"), rotary=(definition.layout.type==="rotary"), spool=(definition.layout.type==="spool"), uni=(definition.layout.type==="universe");   /* the Feed bakes each FRONT at the card's own aspect in placeFeed (keyed on _feedTexGen), so a front pass here was ~180 bakes + uploads thrown away a frame later — backs and live flags only */
    for(let i=0;i<cards.length;i++){ const fm=cards[i], bm=fm.userData.back, live=isLiveCard(meta[i].ci); fm.userData.live=live;
      if(fold){ const fi=meta[i].fi||0, bi=meta[i].bi||0, lf=isLiveCard(fi), lb=isLiveCard(bi); fm.userData.live=lf||lb;   // fold panel: the front carries image fi, the back carries image bi — both are "fronts" (the back is the next image waiting to be turned over), so both take the front shading
        const fs=frontSrc(fi,ar,corner); fm.userData.cardScale=(fs&&fs._cardScale)||1; const oF=fm.material.map; fm.material.map=(lf?liveTex(fs):sharedTex(fs,ar,corner,"front")); tuneEdge(fm.material,fs); fm.material.needsUpdate=true; if(oF&&oF!==fm.material.map&&!oF.__shared)oF.dispose();
        if(bm){ const bs=frontSrc(bi,ar,corner); const oB=bm.material.map; bm.material.map=(lb?liveTex(bs):sharedTex(bs,ar,corner,"front")); tuneEdge(bm.material,bs); bm.material.needsUpdate=true; if(oB&&oB!==bm.material.map&&!oB.__shared)oB.dispose(); }
        continue; }
      if(uni){ const a2=(i===1&&meta[1].turned)?1/ar:ar, fs=frontSrc(meta[i].ci,a2,corner); fm.userData.cardScale=1; const oF=fm.material.map; fm.material.map=(live?liveTex(fs):sharedTex(fs,a2,corner,"front")); tuneEdge(fm.material,fs); fm.material.needsUpdate=true; if(oF&&oF!==fm.material.map&&!oF.__shared)oF.dispose(); continue; }   // universe: card 0 is the front face, card 1 the back (a FrontSide card of its own, so no mirrored image)
      if(!feed){ const fs=(definition.layout.type==="cubic"&&s.faceImages)?cubicCardSrc(i,ar,corner):frontSrc(meta[i].ci,ar,corner); fm.userData.cardScale=(fs&&fs._cardScale)||1; const oldF=fm.material.map; fm.material.map=(live?liveTex(fs):sharedTex(fs,ar,corner,"front")); tuneEdge(fm.material,fs); fm.material.needsUpdate=true; if(oldF&&oldF!==fm.material.map&&!oldF.__shared)oldF.dispose(); }   // live (video) cards skip Core gradient baking — the host bakes it and re-uploads each frame
      if(bm){ const bs=backSrc(meta[i].ci,ar,corner); const oldB=bm.material.map; bm.material.map=(live?liveTex(bs):sharedTex(bs,ar,corner,"back")); tuneEdge(bm.material,bs); bm.material.needsUpdate=true; if(oldB&&oldB!==bm.material.map&&!oldB.__shared)oldB.dispose(); } }
    let keep=null; if(fold||hero||portal||rotary||spool||uni){ keep=[]; const NF=Math.max(1,Math.round(s.frames||1)); for(let k=0;k<NF;k++){ if(isLiveCard(k))continue; const src=frontSrc(k,ar,corner); const t=src?sharedTex(src,ar,corner,"front"):null; if(t){ keep.push(t); if(renderer.initTexture)renderer.initTexture(t); }
        if(uni&&meta[1]&&meta[1].turned){ const s2=frontSrc(k,1/ar,corner), t2=s2?sharedTex(s2,1/ar,corner,"front"):null; if(t2){ keep.push(t2); if(renderer.initTexture)renderer.initTexture(t2); } } } }   /* fold: every image it cycles through stays resident and is uploaded up front — sweeping the one that just turned away meant a full bake + GPU upload at every swap, felt as a hitch on each fold */
    bTexKey=ar+"|"+corner; if(!feed)sweepTex(keep); }   /* a Feed sweeps after placeFeed's re-bake instead, once the fronts have moved on */
  function build(){ disposeCards(); _rb.key="";
    const d=definition, lt=d.layout.type, procMode=lt==="procedural", slotMode=lt==="slots", stackMode=lt==="stack", repeatMode=lt==="repeater"||lt==="spool", physMode=lt==="physics", helixMode=lt==="helix", ribbonMode=lt==="ribbon", parallaxMode=lt==="parallax", sliderMode=lt==="slider", feedMode=lt==="feed", foldMode=lt==="fold", heroMode=lt==="hero", portalMode=lt==="portal", rotaryMode=lt==="rotary", globeMode=lt==="globe", uniMode=lt==="universe", cubicMode=lt==="cubic", cspec=cubicMode?cubicSpec(d):null;
    const RC = lt==="ring" ? ringCounts(d.layout) : null;
    let ringMap=null; if(RC){ ringMap=[]; for(let r=0;r<RC.length;r++) for(let k=0;k<RC[r];k++) ringMap.push({row:r,k:k,rc:RC[r]}); }
    const n = procMode ? proceduralCountFor(d,format) : slotMode ? d.layout.slots.length : stackMode ? d.layout.count : sliderMode ? Math.max(1,(d.layout.count||1)*(d.layout.rows||1)) : feedMode ? feedCountFor(d,format) : (physMode||helixMode||ribbonMode||parallaxMode) ? Math.max(1,d.layout.count||1) : repeatMode ? 1 : foldMode ? (d.layout.sides===3?3:2) : (heroMode||uniMode) ? 2 : portalMode ? 3 : rotaryMode ? ROTARY_CARDS : globeMode ? 0 : cubicMode ? cspec.count : (ringMap?ringMap.length:0);   /* an unknown layout type (a def saved by another build) builds nothing rather than throwing from the boot chain (Peter, 27 Sep 2026) */
    if(!ringMap&&!(procMode||slotMode||stackMode||sliderMode||feedMode||physMode||helixMode||ribbonMode||parallaxMode||repeatMode||foldMode||heroMode||uniMode||portalMode||rotaryMode||globeMode||cubicMode)){ try{ console.warn("[arc-core] unknown layout type: "+lt+" — nothing built"); }catch(_){} }
    const ringScatter = !slotMode && !stackMode && !repeatMode && !physMode && !foldMode && !heroMode && !!d.layout.scatter;   // portal: the flag is tracked here so the rebuild check agrees, but placePortal shuffles the FRAMES, not the three cards // ring + helix + ribbon: disperse images across all cards rather than filling in order
    let perm=null; if(ringScatter){ perm=[...Array(n).keys()]; let sd=(n*2654435761)>>>0; for(let i=n-1;i>0;i--){ sd=(sd*1664525+1013904223)>>>0; const j=sd%(i+1), t=perm[i]; perm[i]=perm[j]; perm[j]=t; } } // stable seeded shuffle (consistent per card count)
    for(let i=0;i<n;i++){
      let m;
      if(slotMode){ m={ slot:i, ci:i, orderIdx:(d.behaviour.order||[]).indexOf(d.layout.slots[i].name) }; if(m.orderIdx<0)m.orderIdx=i; }
      else if(cubicMode){ const nb=cspec.n*cspec.C, nn=cspec.n, ci=ringScatter?perm[i]:i; if(i<nb){ const belt=Math.floor(i/cspec.C), k=i%cspec.C, face=Math.floor(k/nn), q=k%nn; m={ idx:i, ci, belt, k, face, fr:cspec.vertical?belt:(nn-1-q), fc:cspec.vertical?q:(nn-1-belt) }; } else { const c=i-nb, nn2=nn*nn; m={ idx:i, ci, cap:Math.floor(c/nn2), gr:Math.floor((c%nn2)/nn), gc:(c%nn2)%nn }; m.face=4+m.cap; m.fr=m.gr; m.fc=m.gc; } }   // face + cell: the card's home slot, so with Picture per face each card carries its own piece of that face's picture and takes it along on a turn   // Image order: Scatter disperses the library across all six faces with the ring's seeded shuffle   // cubic: belt cards (row/column strip + position along it) fill first, then the two cap grids; images fill in order across all six faces
      else if(foldMode){ m={ idx:i, ci:0, fi:0, bi:1 }; }   // fold: half-panels on one hinge (two-sided: 0 = left, 1 = right; three-sided: all cut as the left half, one on the left and two stacked on the right); fi/bi = the image on each face, set by placeFold
      else if(heroMode||uniMode){ m={ idx:i, ci:i }; }   // hero: two cards, the one leaving and the one arriving; placeHero swaps the roles each step
      else if(portalMode||rotaryMode){ m={ idx:i, ci:i }; }   // rotary: image i rides slot i on card i mod ROTARY_CARDS, placeRotary assigns them   // portal: three cards; image i lives on card i mod 3, placePortal assigns them
      else if(procMode||stackMode||repeatMode||physMode||helixMode||ribbonMode||parallaxMode||sliderMode||feedMode){ m={ idx:i, ci:((helixMode||ribbonMode||parallaxMode||feedMode)&&ringScatter)?perm[i]:i }; } // repeater = one card; physics/helix/ribbon/slider = N independent cards; helix+ribbon can scatter
      else { const rm=ringMap[i]; m={ k:rm.k, row:rm.row, ringCount:rm.rc, ci: ringScatter ? perm[i] : rm.k }; }
      meta.push(m);
      // opaque alpha-tested cutouts (alphaToCoverage = smooth MSAA edges); depth-sort correctly so overlapping cards never bleed through. Flipped to transparent only during fades (see frame loop).
      const fmat=new THREE.MeshBasicMaterial({side:THREE.FrontSide,alphaTest:0.5,alphaToCoverage:true});
      const bmat=new THREE.MeshBasicMaterial({side:THREE.BackSide,alphaTest:0.5,alphaToCoverage:true});
      // Feed: three.js shares ONE uv transform between map and alphaMap (taken from map), so the
      // parallax pan (map.offset/repeat) was silently panning/zooming the corner mask too — corners
      // broke only when Parallax > 0 and varied with card position. Patch: alphaMap samples RAW uvs,
      // so the image pans inside a corner mask that stays pinned to the card.
      // The pan itself is a per-MATERIAL uniform (uPan = repeat.xy, offset.zw), not the texture's
      // offset/repeat: textures are shared across cards now, so a pan on the texture would move every card.
      if(feedMode){ const _dcFor=(mat)=>{ mat.userData.uPan={value:new THREE.Vector4(1,1,0,0)}; return function(sh){ sh.uniforms.uPan=mat.userData.uPan; sh.vertexShader=sh.vertexShader
          .replace("#include <uv_pars_vertex>","#include <uv_pars_vertex>\nvarying vec2 vUvRaw;\nuniform vec4 uPan;")
          .replace("#include <uv_vertex>","#include <uv_vertex>\nvUvRaw = uv;\n#ifdef USE_UV\n\tvUv = uv * uPan.xy + uPan.zw;\n#endif");
        sh.fragmentShader=sh.fragmentShader
          .replace("#include <alphamap_pars_fragment>","#include <alphamap_pars_fragment>\nvarying vec2 vUvRaw;")
          .replace("#include <alphamap_fragment>","#ifdef USE_ALPHAMAP\n\tdiffuseColor.a *= texture2D( alphaMap, vUvRaw ).g;\n#endif"); }; };
        fmat.onBeforeCompile=_dcFor(fmat); bmat.onBeforeCompile=_dcFor(bmat); }
      const _fg=(foldMode&&d.layout.sides===3)?0:i; const cardGeo = (cubicMode&&meta[i].belt!=null) ? (cspec.vertical?new THREE.PlaneGeometry(1,1,CUBIC_SEG,1):new THREE.PlaneGeometry(1,1,1,CUBIC_SEG)) : foldMode ? foldGeo(_fg,false) : ribbonMode ? new THREE.PlaneGeometry(1,1,1,RIB_SEG) : (lt==="ring" ? new THREE.PlaneGeometry(1,1,14,14) : (heroMode||uniMode) ? new THREE.PlaneGeometry(1,1,28,28) : geo);   // sheet layouts build on the SHARED flat plane — per-card 20x20 at build time made every feed/shuffle/slider core expensive to mount (bentos crawled); waveBend upgrades a card lazily the first frame a wave actually bends it   // raycast picking pre-checks the sphere, and wave-displaced vertices leave the flat one   // ribbon: own subdivided geometry so its vertices can bend along the belt; ring: 14x14 segments per card for the step-bend — the bow can progress along either axis (or a diagonal) now, so both need resolution; 4 spans across the width read as straight facets at strong bend (front and back share the instance, so both faces bend together)
      const fmesh=new THREE.Mesh(cardGeo,fmat), bmesh=new THREE.Mesh(foldMode?foldGeo(_fg,true):cardGeo,bmat);
      if(ribbonMode||lt==="ring"||foldMode||heroMode||uniMode||(cubicMode&&meta[i].belt!=null)){ fmesh.frustumCulled=false; bmesh.frustumCulled=false; }   // bent geometry outgrows the static bounding sphere   // ribbon bends its geometry every frame, so the static bounding sphere is wrong and Three.js wrongly culls visible cards
      fmesh.userData.back=bmesh; fmesh.add(bmesh); // back face inherits the card transform (gradient is baked into the textures)
      cards.push(fmesh); inner.add(fmesh);
    }
    if(cubicMode){ bCubeDir=cspec.vertical?"v":"h"; bCubeKey=cspec.key; }
    bN=n; bKey=lt; bScatter=ringScatter; behStart=performance.now()/1000; behClock=0; repIdx=-1; retexture();
  }   // build() no longer replays the entrance — a structural rebuild (count/layout/scatter change from a slider) just re-lays the cards at rest. The entrance ("animate on") fires only on deliberate moments: mount, replay(), restart(), export. So editing params updates live instead of re-staggering every card.
  function startIn(t0){ inStart=(t0!=null?t0:performance.now()/1000); inActive=true; outActive=false; }   /* t0 = deterministic-clock base for exports; omit for realtime */

  function setCardRot(m,fx,fy,fz,tilt){ _eF.set(fx,fy,fz); m.quaternion.setFromEuler(_eF);
    if(tilt&&(tilt.x||tilt.y||tilt.z)){ _eT.set(tilt.x,tilt.y,tilt.z); _qT.setFromEuler(_eT); m.quaternion.multiply(_qT); } }
  function cardTiltFor(i){ const t=s.cardTilt; if(!t) return null;
    if(!s.cardStagger||!s.cardStep) return t;
    const mag=Math.hypot(t.x,t.y,t.z); if(mag<1e-6) return t;
    const k=(mag+i*s.cardStep)/mag; return { x:t.x*k, y:t.y*k, z:t.z*k }; }
  function dispFor(i,now,px,py){ if(!s.dispZ && !s.dispY) return null;
    const w=Math.sin(behClock*(s._dispW!=null?s._dispW:(s.dispSpeed||1)*1.6) + i*(s.dispOffset||0));   // behClock (pausable + deterministic) so displacement freezes on pause and matches the export clock; _dispW is the angular rate paint() set this frame (snapped to the loop during a seamless export)
    return { dy:(s.dispY||0)*w, dz:(s.dispZ||0)*0.25*w }; }   /* Z quarter-strength: full range was wild */
  function waveZ(x,y){ if(!s.waveDepth) return 0;   // the undulating surface: z at any point on the sheet
    const k=(s.waveFreq==null?1:s.waveFreq)*Math.PI/CAM_HALF_H, u=s.waveRadial?Math.hypot(x,y):(s.waveVert?y:x);
    return s.waveDepth*Math.sin(behClock*(s._waveW!=null?s._waveW:(s.waveSpeed||1)*1.2) - u*k); }   // travels across X / radiates from centre; spatial phase is time-independent so loop quantisation holds
  // Bend the card's own vertices onto the surface — the grid acts like a texture wrapped over the wave.
  // Every vertex samples waveZ at its WORLD x/y, so neighbouring cards' edges land on the same swell and the
  // bank reads as one continuous cloth. (Rigid per-card tilt read as venetian blinds — the card must curve.)
  function waveBend(m,cx,cy,sw,sh,cs,zs){ let g=m.geometry, pa=g&&g.attributes&&g.attributes.position; if(!pa)return;
    if(!s.waveDepth){ if(m.userData.waved&&pa.count>9){ const az=pa.array; for(let vi=0;vi<pa.count;vi++)az[vi*3+2]=0; pa.needsUpdate=true; m.userData.waved=false; } return; }
    if(pa.count<9){   // still on the shared flat plane — upgrade THIS card (front + back share the instance); paid once, only where a wave actually runs
      const ng=new THREE.PlaneGeometry(1,1,20,20); ng.computeBoundingSphere(); if(ng.boundingSphere)ng.boundingSphere.radius+=2;   // sphere inflated so raycast picking still hits displaced crests
      m.geometry=ng; m.frustumCulled=false; if(m.userData.back){ m.userData.back.geometry=ng; m.userData.back.frustumCulled=false; }
      g=ng; pa=ng.attributes.position; }
    const ar=pa.array;
    const _cs=cs||1, _zs=zs||1;   // cs/zs: layouts that REFIT under zoom (feed) sample in sheet space and compensate amplitude, so Scale zooms the whole picture instead of retuning the wave
    for(let vi=0;vi<pa.count;vi++)ar[vi*3+2]=_zs*waveZ(_cs*(cx+ar[vi*3]*sw), _cs*(cy+ar[vi*3+1]*sh));
    pa.needsUpdate=true; m.userData.waved=true; }
  function entranceP(rank,now){ if(!inActive)return 1;
    const t=now-inStart-rank*0.06, p=clamp(t/(s.inDur||0.6),0,1);
    if(rank>=(s.layout==="globe"?11:cards.length-1)&&p>=1)inActive=false; return p; }   // Global has no card meshes: its sweep is 12 ranks, and the entrance ends with the last of them
  // one transform for both entrance and exit; e is presence (1 = fully present, 0 = gone)
  function applyAnim(type,variant,e,o){ const dist=s.distance||1; let {px,py,pz,sc,op,rz}=o;
    if(type==="Fade"){ op*=e; }
    else if(type==="Scale"){ sc*=(1-0.6*dist)+(0.6*dist)*e; op*=e; }
    else if(type==="Position"){ const k=(1-e)*dist*2.2, v={1:[0,-1,0],2:[0,1,0],3:[1,0,0],4:[-1,0,0]}[variant]||[0,-1,0]; px+=v[0]*k; py+=v[1]*k; pz+=v[2]*k; op*=e; }
    else if(type==="Rotate"){ rz+=(1-e)*dist*0.9; sc*=0.6+0.4*e; op*=e; }
    return {px,py,pz,sc,op,rz}; }
  // per-card presence + which animation drives it this frame; exit overrides entrance (they never overlap in time)
  // rank = the card's position along the formation (depth/index), so in/out sweep the layers in order, not by creation index
  function animState(rank,now){
    if(outActive){ const q=clamp((now-outStart-rank*0.06)/(outDur||0.6),0,1); return { e:1-easeFn(q), type:outType, variant:outVariant }; }
    return { e:easeFn(entranceP(rank,now)), type:inTypeO||s.inType, variant:(inVariantO!=null?inVariantO:s.inVariant) }; }

  function placeRing(now,rot,det){
    const _pace=s.pace||1, _ws=(s.speed||0)*0.96*_pace, _wfFree=(s.rampCycle||0)*2.1*_pace;
    const _focusOff=s.rampCycle?behClock*((det&&_ws>1e-6)?Math.round(_wfFree/_ws)*_ws:_wfFree):0;   // ramp-cycle focus sweep; live = free rate, export (det) snaps to whole focus orbits per loop so the seamless loop joins
    for(let i=0;i<cards.length;i++){ const m=cards[i],d=meta[i];
      const ringDir=(s.ringDirAlt&&(d.row%2===1))?-1:1, ringSpeedMul=1+d.row*(s.ringSpeedOffset||0);
      const extraRot=rot*(ringDir*ringSpeedMul-1);   // group rotation supplies the base spin; this adds each ring's own direction/speed (0 when both off → identical to before)
      const rc=d.ringCount||s.perRow;
      const a=(d.k/rc)*Math.PI*2+extraRot;
      const dirx=s.plane==="horizontal"?Math.sin(a):Math.cos(a), diry=s.plane==="horizontal"?0:Math.sin(a), dirz=s.plane==="horizontal"?Math.cos(a):0;
      const sf=rc>1?(d.k/(rc-1))-0.5:0;
      const stacked=(s.ringLayer?s.ringLayer==="stacked":s.plane==="horizontal"), rowF=s.rows>1?(d.row-(s.rows-1)/2):0;   // Layering: stacked = rows offset vertically; concentric = rows fan outward. Defaults to plane (horizontal=stacked, frontal=concentric)
      const radial=s.radius+(stacked?0:d.row*(s.ringGap||0))+(s.stagger.radial||0)*sf;
      const scMul=s.scaleRamp?Math.max(0.25,1+s.scaleRamp*Math.cos((a+rot)-((s.rampFocus||0)+_focusOff))):1;
      let pz=dirz*radial+(scMul-1)*0.7, px=dirx*radial, py=diry*radial+(s.stagger.vertical||0)*sf+(stacked?rowF*(s.ringGap||0):0);
      if(s.plane==="frontal"&&!(s.scaleRamp>0)&&s.ringDepth) pz+=Math.sin(a)*s.ringDepth*11;   // Depth sweeps the ring through real Z — a coin tilted in depth, cards passing near then far; continuous in a, so the loop stays seamless. Ramp keeps its own depth language, same guard as the interlock tilt
      const dsp=dispFor(i,now,px,py); if(dsp){ py+=dsp.dy; pz+=dsp.dz; }
      const an=animState(i,now), r=applyAnim(an.type,an.variant,an.e,{px,py,pz,sc:s.cardSize*scMul,op:1,rz:0});
      m.position.set(r.px,r.py,r.pz); m.scale.set(r.sc*s.aspect,r.sc,1);
      const ct=cardTiltFor(i);
      if(s.plane==="horizontal"&&s.facing==="outward") setCardRot(m,0,a,r.rz,ct);
      else if(s.plane==="frontal"&&s.facing==="upright") setCardRot(m,0,0,-rot+r.rz,ct);
      else setCardRot(m,0,0,r.rz,ct);
      { const bendK=(s.cardBend||0)*(s._bendV||0)*clamp(10/(rc||10),0.5,1);   // density damp: a packed ring turns overlapping flexes into churn, so the felt bend eases down as cards-per-ring rises — full strength to 10 cards, half at 20+. The Bend dial still scales on top
        if(bendK){ // air-pressure flex: the bow progresses DOWN the card (crease at the horizontal centreline) and
          // the top/bottom halves TRAIL the move — displaced along the negative travel tangent, not the card
          // normal, which is what air pushing on a moving card actually does. The tangent is carried into the
          // card's final local space, so compound tilts (the flat-table build) still flex against their travel.
          const tanx=s.plane==="horizontal"?Math.cos(a):-Math.sin(a), tany=s.plane==="horizontal"?0:Math.cos(a), tanz=s.plane==="horizontal"?-Math.sin(a):0;
          _vT.set(tanx,tany,tanz).applyQuaternion(_qT.copy(m.quaternion).invert());
          // the displacement must leave the card's PLANE — an in-plane lag just skews the rectangle, which reads
          // as the centre offsetting, not a bend. Bow out along local z; the SIDE comes from where the travel
          // actually meets the face (the tangent's local-z component), so a tilted card bows away from the air.
          // Edge-on travel has no meeting side, so the bow follows direction via the signed bend window instead.
          { const S=Math.abs(_vT.z)>0.12?(_vT.z>0?1:-1):1;
            // the bend PROGRESSES along the in-plane perpendicular of the travel, automatically: horizontal travel
            // bows down the card (the signed-off look), a vertically-stacked arrangement bows across it, and a
            // diagonal gets the correct diagonal crease — no direction toggle to remember. Travel mostly
            // face-first (in-plane component too small to trust) falls back to the vertical progression.
            let _px2=0,_py2=1;   // progression axis: vertical bow by default (crease horizontal)
            if(s.bendAxis==="h"){ _px2=1; _py2=0; }
            else if(s.bendAxis!=="v"){ const _iin=Math.hypot(_vT.x,_vT.y); if(_iin>0.25){ _px2=_vT.x/_iin; _py2=_vT.y/_iin; } }   // auto: ALONG the card-local travel — a horizontal orbit bends edge to edge, a vertical one top to bottom. The manual settings force it when taste disagrees with the rule
            const g2=m.geometry, pa=g2.attributes.position, base=g2.userData.flat||(g2.userData.flat=pa.array.slice());
            for(let vi=0;vi<pa.count;vi++){ const bx=base[vi*3], by=base[vi*3+1], sD=bx*_px2+by*_py2, lag=(sD*sD-1/12)*bendK*1.9;   // parabola along the progression axis, mean-recentred — the profile Peter signed off. The envelope pins the flex to zero at step start/end, so the recentre cannot kick: displacement only exists mid-move
              pa.setXYZ(vi, bx, by, base[vi*3+2]-S*lag); } pa.needsUpdate=true; m.userData.bent=1; } }
        else if(m.userData.bent){ const g2=m.geometry, pa=g2.attributes.position, base=g2.userData.flat; if(base){ for(let vi=0;vi<pa.count;vi++)pa.setXYZ(vi,base[vi*3],base[vi*3+1],base[vi*3+2]); pa.needsUpdate=true; } m.userData.bent=0; } }   // one restore write at rest
      if(s.plane==="frontal" && !(s.scaleRamp>0)){ const th=(s.ringDepth!=null?s.ringDepth:0.05), h=th/2, sh=Math.sin(h); if(sh){ _qT.set(sh*Math.cos(a),sh*Math.sin(a),0,Math.cos(h)); m.quaternion.premultiply(_qT); } }   // tiny tilt about the radial axis: each card's leading edge comes forward, trailing edge goes back, so neighbours interlock into a seamless weave (no card wholly in front or behind). Amount = the Depth parameter. Dropped the instant scaleRamp leaves 0 — the ramp supplies its own loop depth, and any tilt at all would poke a corner through a neighbour.
      m.material.opacity=clamp(r.op,0,1); m.renderOrder=Math.round(r.pz*100);
    }
  }
  // parallax: cards scattered at varied depth, drifting along one axis; nearer cards cross faster. Shared-rate phase → every card wraps together for a seamless loop.
  function placeParallax(now){
    const N=cards.length, dir=(s.direction==="reverse")?-1:1, horiz=s.parallaxAxis!=="vertical";
    const spreadX=s.spreadX||9, spreadY=s.spreadY||6, depth=(s.parallaxDepth==null?4:s.parallaxDepth), alongHalf=(horiz?spreadX:spreadY)*0.5, crossSpread=horiz?spreadY:spreadX, visAlong=(horiz?physBounds().hw:physBounds().hh);
    const t=behClock*(s.pace||1)*(s.speed||0)*0.4;   // one seamless loop per unit of t
    const pStep=!!s.parallaxStep, pHold=s.hold||1, pTrans=Math.max(0.001,s.transition||0.5), pPeriod=pHold+pTrans, pStag=clamp(s.parallaxStagger||0,0,1), pDrift=clamp(s.drift||0,0,1), _ptB=behClock*(s.pace||1), pNN=Math.floor(_ptB/pPeriod), pLoc=_ptB-pNN*pPeriod, pSteps=Math.max(2,Math.round(N/Math.max(1,s.parStepSize||1)));   // pulse-step: whole field jumps (N/pSteps) card-slots per period; Step size sets the jump; stagger cascades; drift creeps in the hold
    const hsh=(i,k)=>{ const x=Math.sin((i+1)*127.1+k*311.7)*43758.5453; return x-Math.floor(x); };
    const depthMode=s.parallaxAxis==="depth";   // Z-travel: cards fly toward the camera (Direction flips toward/away) and dissolve as they pass
    for(let i=0;i<N;i++){ const m=cards[i], d=meta[i], id=d.idx==null?i:d.idx;
      const r2=hsh(id,2), zN=hsh(id,3), r1=((i+0.5)+(hsh(id,1)-0.5)*0.85)/N;   // stratified phase → even spread along the drift (no clumping / side bias)
      let tCard=t; if(pStep){ const ts=pHold*(1-pStag)+pHold*pStag*r1, pp=clamp((pLoc-ts)/pTrans,0,1); tCard=(pNN+easeFn(pp)*(1-pDrift)+(pLoc/pPeriod)*pDrift)/pSteps; }   // step: pSteps per wrap (seamless); stagger cascades by phase; drift creeps in the hold
      const ph=(((r1+dir*tCard)%1)+1)%1;                            // shared-rate phase → all wrap together (seamless)
      const cf=(((id+1)*0.61803398875)%1), r5=hsh(id,5), r6=hsh(id,6);   // golden-ratio low-discrepancy → even cross spread; per-card hashes for scatter/spin
      let px,py,pz,sc,op=1,rz;
      if(depthMode){
        const zStart=-Math.max(2.5, depth*3.5), zEnd=CAM_DIST*0.4, zSpan=zEnd-zStart, zPos=zStart+ph*zSpan;   // Depth sets the runway; end in the mid-distance (not up at the camera) so the whole fade plays out in the slow zone → smooth 100→0, no fast-zone cut
        const rx=(0.5+0.7548776662*(id+1))%1, ry=(0.5+0.5698402910*(id+1))%1;   // R2 low-discrepancy sequence → even 2D scatter, minimal overlap (no double-cards)
        px=(rx-0.5)*spreadX*0.85; py=(ry-0.5)*spreadY*0.85; pz=zPos; sc=s.cardSize*(0.8+r2*0.4);
        const fi=clamp((zPos-zStart)/(zSpan*0.25),0,1), fo=clamp((zEnd-zPos)/(zSpan*0.55),0,1); op=(fi*fi*(3-2*fi))*(fo*fo*(3-2*fo));   // gradual smoothstep; fade-out spans the near half so cards dissolve to zero well before the camera (no pop)
        rz=(s.spin||0)*Math.PI*2*((0.6+r5*0.7)*ph+r6);
      } else {
        pz=(zN-0.5)*depth; sc=Math.max(0.1, s.cardSize*(1+(zN-0.5)*2*(s.randScale||0)));   // size tracks depth → foreground cards always larger than background (parallax rule)
        const span=2*((visAlong+alongHalf+sc*0.5*s.aspect+0.5)+visAlong*(0.35+depth*0.06)*zN);   // wrap travel (frame + spread) + a fixed depth-driven speed spread
        const along=(ph-0.5)*span, off=(cf-0.5+(r2-0.5)*0.08)*crossSpread;
        px=horiz?along:off; py=horiz?off:along;
        rz=(-dir)*(s.spin||0)*Math.PI*2*((0.6+r5*0.7)*ph+r6);   // spin follows travel (flips on reverse); phase-driven so the wrap stays seamless (off-frame)
      }
      const dsp=dispFor(i,now,px,py); let PZ=pz; if(dsp)PZ+=dsp.dz;
      const an=animState(i,now), r=applyAnim(an.type,an.variant,an.e,{px,py,pz:PZ,sc,op,rz});
      const _srx=(s.spinX||0)*Math.PI*2*((0.6+hsh(id,7)*0.7)*ph+hsh(id,8)), _sry=(s.spinY||0)*Math.PI*2*((0.6+hsh(id,9)*0.7)*ph+hsh(id,10));
      m.position.set(r.px,r.py,r.pz); m.scale.set(r.sc*s.aspect,r.sc,1); setCardRot(m,_srx,_sry,r.rz,cardTiltFor(i));
      waveBend(m,r.px,r.py,r.sc*s.aspect,r.sc);
      m.material.opacity=clamp(r.op,0,1); m.renderOrder=Math.round(r.pz*100);
    }
  }
  // slider: cards slide through the frame centre along one axis with a gap between them; one card focused at a time. Stepped (eased one card-width per step) or continuous scroll. Optional depth push toward camera on the centred card. Stagger offsets each card's transition so exit/enter feel offset (still re-converges to even spacing at rest, so the loop stays seamless).
  function placeSlider(now){ const N=cards.length; if(!N)return;
    const vertical=(s.sliderAxis==="vertical"), baseDir=(s.direction==="reverse")?-1:1;
    const R=Math.max(1,Math.round(s.sliderRows||1)), alt=!!s.sliderAlt;
    const cardAlong=vertical?s.cardSize:s.cardSize*s.aspect, cardCross=vertical?s.cardSize*s.aspect:s.cardSize;
    const gap=(s.gap==null?0.5:s.gap), pitch=Math.max(0.01,cardAlong+gap);
    const rowGap=(s.sliderRowGap==null?0.3:s.sliderRowGap), rowPitch=cardCross+rowGap, stackCross=R*cardCross+Math.max(0,R-1)*rowGap;
    const Z=(R>1)?Math.min(SLIDER_ZOOM,(2*CAM_HALF_H*0.9/(s.viewScale||1))/Math.max(0.01,stackCross)):SLIDER_ZOOM;   // >1 row: shrink so every row fits the frame height regardless of the user's Scale; 1 row keeps the full zoom
    const stepped=!s.continuous, hold=s.hold||1, trans=Math.max(0.001,s.transition||0.5), period=hold+trans;
    const tB=behClock*(s.pace||1), step=pitch*Math.max(0.1,s.stepSize||1), nn=Math.floor(tB/period), loc=tB-nn*period;
    const stag=clamp(s.sliderStagger||0,0,1), depthAmt=(s.sliderDepth||0);
    for(let i=0;i<N;i++){ const m=cards[i];
      const row=i%R, col=Math.floor(i/R), nRow=Math.max(1,Math.ceil((N-row)/R)), span=nRow*pitch, dir=baseDir*((alt&&row%2===1)?-1:1);   // round-robin cards → rows; alternate rows can run the opposite way
      let scroll;
      if(stepped){ const frac=col/nRow, dr=clamp(s.drift||0,0,1);
        const fD=dir>0?frac:(nRow>0?(nRow-1-col)/nRow:0), o=fD*stag*Math.max(0.05,gap/pitch-0.1)*(2/easeSlope)*trans*trans/period;   /* gap-aware envelope (sim-validated): the cascade only ever spends the free space between cards */   /* one smooth ramp per card; phases span a full lap (seam-continuous, order-safe), bunching toward sync as stag drops */
        const tt=tB-o, nn2=Math.floor(tt/period), loc2=tt-nn2*period;
        scroll=(nn2+easeFn(clamp((loc2-hold)/trans,0,1))*(1-dr)+(loc2/period)*dr)*step*dir; }
      else scroll=behClock*(s.speed||0)*5*(s.pace||1)*dir;
      let a=col*pitch-scroll; a=((a%span)+span)%span; if(a>span/2)a-=span;   // wrap this row's card into its centre band
      const centred=clamp(1-Math.abs(a)/pitch,0,1), pz=depthAmt*centred, cross=(row-(R-1)/2)*rowPitch;
      const edge=clamp((span/2-Math.abs(a))/Math.max(0.001,pitch*0.6),0,1);   // fade to 0 right at the wrap seam so a card teleports across (‑span/2 ↔ +span/2) while invisible → seamless loop even when the seam is on-screen (few / small cards)
      const px=vertical?cross:a, py=vertical?(-a):cross;   // horizontal: slide X, stack rows on Y; vertical: slide Y, stack rows on X
      const dsp=dispFor(i,now,px,py); let PZ=pz; if(dsp)PZ+=dsp.dz;
      const an=animState(i,now), r=applyAnim(an.type,an.variant,an.e,{px,py,pz:PZ,sc:s.cardSize,op:edge,rz:0});
      const _sp=Math.max(-1,Math.min(1,a/pitch)), _D2R=Math.PI/180;   /* spin: rotate in/out of frame with travel — zero when centred, growing with distance, sign flips across the centre */
      m.position.set(r.px*Z,r.py*Z,r.pz*Z); m.scale.set(r.sc*s.aspect*Z,r.sc*Z,1); setCardRot(m,(s.sliderSpinX||0)*_D2R*_sp,(s.sliderSpinY||0)*_D2R*_sp,r.rz+(s.sliderSpinZ||0)*_D2R*_sp,cardTiltFor(i));
      waveBend(m,r.px*Z,r.py*Z,r.sc*s.aspect*Z,r.sc*Z);
      m.material.opacity=clamp(r.op,0,1); m.renderOrder=Math.round(r.pz*Z*100)+(centred>0.5?1000:0);
    }
  }
  // feed: a scrolling contact sheet that always fills the format. Strips fill the fixed axis edge-to-edge (Size sets how many); cards tile tight along the scroll axis and wrap seamlessly. Size variance gives each card a random length (true masonry) — the column is normalised so its total stays constant, keeping the loop seamless — and the texture is UV-cropped to each card's aspect so nothing distorts. Speed offset scrolls columns at integer-multiple rates (still seamless); Offset staggers their start.
  function placeFeed(now){ const N=cards.length; if(!N)return;
    const S=(s.fitScale||1), HH=CAM_HALF_H/S, HW=HH*(camera.aspect||1), fullW=2*HW, fullH=2*HH, frameAsp=(camera.aspect||1);   // viewScale no longer folds in AT ALL: Scale is a true zoom of the whole component via the outer scale. Zooming right out reveals the sheet as a floating slab (deliberate — the old refit protected the edges but made Scale a no-op), and the wave rides the sheet so it zooms coherently with the cards
    const vertical=(s.feedAxis!=="horizontal"), OVER=1.7;   // overscan so a pose tilt never reveals the grid edges
    const gap=(s.gap==null?0:s.gap)/S, texA=(s.aspect||1), dir=(s.direction==="reverse")?-1:1;
    const off=clamp(s.feedOffset||0,0,1), sizeVar=clamp(s.feedVar||0,0,1), spdVar=clamp(s.feedSpeed||0,0,1), par=clamp(s.feedParallax||0,0,1);
    const stripsVis=Math.max(1,Math.round(s.feedCols||4));   // fixed-axis strip count = Columns (vertical) / Rows (horizontal)
    const stripPitch=(vertical?fullW:fullH)/stripsVis, cardCross=Math.max(stripPitch*0.05,stripPitch-gap), overC=Math.ceil(stripsVis*(OVER-1)/2), strips=stripsVis+2*overC;   // floor: a gap wider than the pitch used to go negative and flip the card, "growing" again
    const baseAlong=(vertical?cardCross/texA:cardCross*texA), alongPitch=baseAlong+gap;
    const alongFull=(vertical?fullH:fullW)*OVER, K=Math.max(1,Math.ceil(alongFull/Math.max(0.001,alongPitch))+2), span=K*alongPitch;
    const baseRate=behClock*(s.speed||0)*5*(s.pace||1)/S;
    const stepped=!!s.feedStep, hold=s.hold||1, trans=Math.max(0.001,s.transition||0.5), period=hold+trans, _tB=behClock*(s.pace||1), _nn=Math.floor(_tB/period), _loc=_tB-_nn*period, stag=clamp(s.feedStagger||0,0,1), drift=clamp(s.feedDrift||0,0,1);
    const hsh=(a,b)=>{ const x=Math.sin((a+1)*127.1+(b+1)*311.7)*43758.5453; return x-Math.floor(x); }, RANGE=0.62;
    const _wk=(s.waveFreq==null?1:s.waveFreq)*Math.PI/CAM_HALF_H, _wseg=Math.max(cardCross,baseAlong)/20;   // biggest chord on the 20-seg card grid
    const _wBias=s.waveDepth?(s.waveDepth*Math.pow(_wk*_wseg,2)/8)*1.3+0.001:0;   // strip separation > max chord sag: neighbours' piecewise approximations stray each side of the true sine by up to depth*(k*seg)^2/8, and a bias smaller than that lets them interpenetrate per-segment — the castellated-teeth artefact. Scales with card size, so it stays microscopic on dense grids
    let _rebaked=false;   /* any card re-baked this frame → sweep the shared textures it left behind */
    for(let strip=0; strip<strips; strip++){
      let raw=[], sum=0; for(let k=0;k<K;k++){ const r=1+sizeVar*(hsh(strip*131+7,k)*2-1)*RANGE; raw.push(r); sum+=r; }
      const norm=(sum>1e-6?K/sum:1), _fR=(stripsVis>1?(strip-overC)/(stripsVis-1):0), _fT=clamp(_fR,0,1), spdMult=Math.max(0.15,Math.pow(1+spdVar*2.5,_fR));   // GEOMETRIC speed ramp, monotonic left->right across the FULL range incl. overscan: visible columns keep the 1x -> (1+2.5v)x span, left overscan keeps slowing by ratio (never static), right overscan keeps accelerating past the fastest
      let scroll; if(stepped){
        const _fD=dir>0?_fT:1-_fT, _o=_fD*stag*Math.max(0.05,gap/alongPitch-0.1)*(2/easeSlope)*trans*trans/period;
        const _tt=_tB-_o, _nn2=Math.floor(_tt/period), _loc2=_tt-_nn2*period;
        scroll=(_nn2+easeFn(clamp((_loc2-hold)/trans,0,1))*(1-drift)+(_loc2/period)*drift)*alongPitch*dir + off*strip*alongPitch; } else scroll=baseRate*dir*spdMult + off*strip*alongPitch;   // stepped: Offset shifts column position (static), Stagger cascades the step timing (timing frac stays clamped to [0,1] — past-range values would push a column's step outside the cycle and freeze it), Drift creeps in the hold
      const crossPos=(strip-overC+0.5)*stripPitch-(vertical?HW:HH);   // visible strips fill the frame exactly; overC strips of overscan sit off-frame each side (for pose)
      let cum=0;
      for(let k=0;k<K;k++){ const i=strip*K+k; if(i>=N)break; const m=cards[i];
        const along=raw[k]*norm*baseAlong;
        let a=(cum+along/2)-scroll; a=((a%span)+span)%span; a-=span/2; cum+=along+gap;
        const cW=vertical?cardCross:along, cH=vertical?along:cardCross, cardA=cW/Math.max(0.001,cH);
        const _fck=Math.round(cardA*100)+"_"+Math.round((s.corner||0)*100)+"_"+_feedTexGen;   // re-bake when aspect/corner changes OR retexture ran; corners come from a fixed alphaMap so the image can pan for parallax
        if(m.userData.fck!==_fck){ const _ci=meta[i].ci, _cor=(s.corner==null?0:s.corner), _fs=frontSrc(_ci,cardA,0), _old=m.material.map; m.userData.cardScale=(_fs&&_fs._cardScale)||1; m.material.map=(m.userData.live?liveTex(_fs):sharedTex(_fs,cardA,0,"front")); tuneEdge(m.material,_fs); if(_old&&_old!==m.material.map&&!_old.__shared)_old.dispose(); _rebaked=true;
          const _oa=m.material.alphaMap; m.material.alphaMap=(_cor>0)?sharedTex(feedCornerCanvas(cardA,_cor),cardA,0,"alpha"):null; if(_oa&&_oa!==m.material.alphaMap&&!_oa.__shared)_oa.dispose();
          tuneEdge(m.material,{_softEdge:_cor>0});   // rounded feed cards carry their corner in an alphaMap — alphaTest would threshold that soft mask to a 1-bit staircase (the Feed edge aliasing); blend it instead
          m.material.needsUpdate=true; m.userData.fck=_fck; }
        { const _up=m.material.userData.uPan; if(_up){ if(par>0){ const _z=1/(1+par*0.5), _mg=(1-_z)/2, _aN=Math.max(-1,Math.min(1,a/(span/2))); _up.value.set(_z,_z,(1-_z)/2+(vertical?0:_aN*_mg),(1-_z)/2+(vertical?_aN*_mg:0)); } else if(_up.value.x!==1){ _up.value.set(1,1,0,0); } } }   /* the parallax pan rides the material's own uniform — the map is shared with every other card showing this image */
        const px=vertical?crossPos:a, py=vertical?a:crossPos;
        const dsp=dispFor(i,now,px,py); let PY=py, PZ=0; if(dsp){ PY+=dsp.dy; PZ+=dsp.dz; }
        const an=animState(i,now), r=applyAnim(an.type,an.variant,an.e,{px,py:PY,pz:PZ,sc:1,op:1,rz:0});
        m.position.set(r.px,r.py,r.pz); m.scale.set(cW*r.sc,cH*r.sc,1); setCardRot(m,0,0,r.rz,cardTiltFor(i));
        if(s.waveDepth){ if(vertical)m.scale.x*=1.006; else m.scale.y*=1.006; m.position.z+=(strip-(strips-1)/2)*_wBias; }
        waveBend(m,r.px,r.py,cW*r.sc,cH*r.sc);
        m.material.opacity=clamp(r.op,0,1); m.renderOrder=Math.round(r.pz*100);
      }
    }
    for(let i=strips*K; i<N; i++){ cards[i].material.opacity=0; cards[i].position.set(0,0,-999); }
    if(_rebaked)sweepTex();
  }
  function placeSlots(now){
    const d=definition, slots=d.layout.slots, order=d.behaviour.order||[], len=order.length, byName={};
    slots.forEach(sl=>byName[sl.name]=sl);
    const cyc=s.behaviour==="cycle"&&len>1, dir=s.direction==="reverse"?-1:1, cont=s.continuous, hold=cont?0:(s.hold||1.8), trans=s.transition||0.6, period=hold+trans, drS=cont?0:clamp(s.drift||0,0,1);   // stepped-mode drift: bleed a continuous creep into the hold (same phase mix as the ring)
    const depthScale=s.cardDepth?(s.cardDepth/0.6):1, tBeh=behClock*(s.pace||1), stag=clamp(s.slotStagger||0,0,1);   // stagger: each card starts its cycle transition at its own offset within the hold window (cascade)
    const steps=cyc?Math.floor(tBeh/period):0, local=cyc?(tBeh-steps*period):0, adv=Math.max(1,Math.round(s.stepSize||1));
    for(let i=0;i<cards.length;i++){ const m=cards[i],mt=meta[i]; let pos,scale,op;
      if(cyc){ const frac2=(len>1?mt.orderIdx/len:0);
        const f2D=dir>0?frac2:(len>1?(len-1-mt.orderIdx)/len:0), o2=f2D*stag*0.55*(2/easeSlope)*trans*trans/period, tt2=tBeh-o2, st2=Math.floor(tt2/period), loc2=tt2-st2*period;
        const eW=(loc2<hold?0:clamp((loc2-hold)/trans,0,1)), P=st2+(cont?eW:(easeFn(eW)*(1-drS)+(loc2/period)*drS));   /* one ramp per card; full-lap phase curve keeps the cycle seamless and ordered */
        const Q=P*adv, stepsB=Math.floor(Q), e2=Q-stepsB;   // Step size = positions swept per step: the eased gesture hops slot-to-slot through every intermediate, wrapping — a straight A->A+adv lerp collapsed at multiples of the slot count and never showed the pass-through
        const baseIdx=(((mt.orderIdx+stepsB*dir)%len)+len)%len, nextIdx=(((baseIdx+dir)%len)+len)%len;
        const from=byName[order[baseIdx]], to=byName[order[nextIdx]];
        pos=lerp3(from.pos,to.pos,e2); scale=lerp(from.scale==null?1:from.scale,to.scale==null?1:to.scale,e2); op=lerp(from.opacity==null?1:from.opacity,to.opacity==null?1:to.opacity,e2);
      } else { const sl=slots[mt.slot]; pos=sl.pos.slice(); scale=sl.scale==null?1:sl.scale; op=sl.opacity==null?1:sl.opacity; }
      pos[2]*=depthScale; const dsp=dispFor(i,now,pos[0],pos[1]); if(dsp){ pos[1]+=dsp.dy; pos[2]+=dsp.dz; }
      const an=animState(i,now), r=applyAnim(an.type,an.variant,an.e,{px:pos[0],py:pos[1],pz:pos[2],sc:scale*s.cardSize,op,rz:0});
      m.position.set(r.px,r.py,r.pz); m.scale.set(r.sc*s.aspect,r.sc,1); setCardRot(m,0,0,r.rz,cardTiltFor(i));
      waveBend(m,r.px,r.py,r.sc*s.aspect,r.sc);
      m.material.opacity=clamp(r.op,0,1); m.renderOrder=Math.round(r.pz*100);
    }
  }
  function placeStack(now){
    const N=Math.max(1,s.stackCount||1), gap=s.gap||0.5, flo=s.falloff||0, drop=s.drop||2.5, fallPow=s.fall||2.2;
    const frontZ=(N-1)*gap/2, slotZ=j=>frontZ-j*gap, slotScale=j=>Math.max(0.2,1-j*flo);
    const moving=s.behaviour==="drop", dir=s.direction==="reverse"?-1:1, hold=s.continuous?0:(s.hold||1.0), trans=s.transition||0.5, period=hold+trans;
    const tB=behClock*(s.pace||1), n=moving?Math.floor(tB/period):0, loc=moving?tB-n*period:0;
    const p=(!moving||loc<hold)?0:clamp((loc-hold)/trans,0,1), a=(s.continuous?p:easeFn(p)), fp=easeFn(p);   // belt shift: linear in continuous / eased in stepped. The card dropping off the front ALWAYS follows the Motion-tab easing curve (fp) — Fall power curve superseded
    for(let i=0;i<cards.length;i++){ const m=cards[i]; const slot=(((i-dir*n)%N)+N)%N; let z,sc,oy=0,op=1,rz=0,rx=0;
      if(moving && a>0 && dir>0 && slot===0){ z=slotZ(0); sc=slotScale(0); oy=-drop*fp; op=1-clamp((fp-0.45)/0.55,0,1); rz=(s.dropTurn||0)*fp; rx=(s.dropTumble||0)*fp; z+=Math.abs(oy)*0.3; }   // push forward as it falls so it stays in front of the card moving into the front slot (also fixes tumble cut-through); spin (Drop turn) + tumble (Drop tumble)
      else if(moving && a>0 && dir<0 && slot===N-1){ z=slotZ(0); sc=slotScale(0); oy=-drop*(1-a); op=clamp(a/0.6,0,1); rz=(s.dropTurn||0)*(1-a); rx=(s.dropTumble||0)*(1-a); z+=Math.abs(oy)*0.3; }
      else if(moving && a>0){ const to=slot-dir; z=lerp(slotZ(slot),slotZ(to),a); sc=lerp(slotScale(slot),slotScale(to),a);
        if(dir>0&&slot===N-1) op=clamp(a/0.55,0,1); else if(dir<0&&slot===N-2) op=1-clamp((a-0.45)/0.55,0,1); }   // forward: back buffer fades in as it joins the stack; reverse: the card sliding into the back buffer fades out
      else { z=slotZ(slot); sc=slotScale(slot); if(moving && slot===N-1) op=0; }   // back slot is the hidden buffer in both directions (was hiding the front on reverse → empty front + vanishing card)
      const dsp=dispFor(i,now,0,oy); if(dsp){ oy+=dsp.dy; z+=dsp.dz; }
      const an=animState(slot,now), r=applyAnim(an.type,an.variant,an.e,{px:0,py:oy,pz:z,sc:sc*s.cardSize,op,rz:rz});
      m.position.set(r.px,r.py,r.pz); m.scale.set(r.sc*s.aspect,r.sc,1); setCardRot(m,rx,0,r.rz,cardTiltFor(i));
      m.material.opacity=clamp(r.op,0,1);
      const dropping=moving&&a>0&&((dir>0&&slot===0)||(dir<0&&slot===N-1));   // the falling front card renders on top (depthTest off) so its tilt/tumble never gets cut by the stack behind it
      m.material.depthTest=!dropping; if(m.userData.back)m.userData.back.material.depthTest=!dropping;
      m.renderOrder=dropping?10000:Math.round(z*100);
    }
  }
  // fold panel geometry: half a card with its hinge on the origin (panel 0 = left half, 1 = right). The FRONT samples
  // the panel's own half of its image; the BACK samples the OTHER half, mirrored — so once a panel has turned over
  // to the far side it shows that side's half of the next image, and the two backs complete a whole card.
  function foldGeo(i,back){ const g=new THREE.PlaneGeometry(0.5,1,1,1); g.translate(i===0?-0.25:0.25,0,0); const uv=g.attributes.uv;
    for(let k=0;k<uv.count;k++){ const u=uv.getX(k); uv.setX(k, back ? (i===0?1-0.5*u:0.5-0.5*u) : (i===0?0.5*u:0.5+0.5*u)); } uv.needsUpdate=true; return g; }
  // fold: one card of two half-panels hinged down the centre. Each step the panel on the leading side folds over onto
  // the other (its back carries that half of the next image), then the other swings round behind to complete it — the
  // card is face-on again showing the next image, and two panels cycle the whole bank. Both panels turn the same way
  // (+pi about the hinge), leader first; Overlap starts the follower earlier, until at 1 they turn together (a plain
  // flip). The hidden face is re-dressed at the edge-on instant, so the swap is never seen. frames images per loop.
  function placeFold(now,det){ const P=cards.length; if(P<2)return; const three=(P===3);
    const N=Math.max(1,Math.round(s.frames||1)), stepped=!s.continuous, hold=stepped?(s.hold||1):0, trans=Math.max(0.05,s.transition||0.6), period=hold+trans;
    const tB=behClock*(s.pace||1), nn=Math.floor(tB/period), loc=tB-nn*period, pp=clamp((loc-hold)/trans,0,1), dr=clamp(s.drift||0,0,1), x=loc/period, hf=hold/period;
    const a=0.5+0.5*clamp(s.foldOverlap==null?0.5:s.foldOverlap,0,1);   // overlap → each swing takes fraction a of the transition, the follower starts at 1-a and ends at 1. The leading half always lands first, so the new right half is down before the new left arrives — one image across the card at every instant
    // DRIFT (stepped): the tail of the move. The whole card turns rigidly about the hinge at a steady rate through the WHOLE
    // step — hold and transition alike — up to a quarter turn per step at 100%, in the fold's direction; the eased swings ride
    // on top and cover the rest of each half-turn. So a half lands from its fold still moving at the drift rate, keeps flowing
    // through the hold and into the next fold, and never stops (a turn that started in the hold read as stop-then-drift; a
    // linear creep mixed into the swing made the transition itself feel linear — Peter, 20 Sep). Continuous: no hold, so
    // drift raises the linear floor under the swings instead.
    const D0=stepped?dr*(Math.PI/2):0, delta=D0*x;
    // swing windows in step units (x). Stepped: the leading half's window starts EARLY with drift — back to the start of the
    // hold at 100% — so the next fold begins opening, slow and eased, while the card is still turning (drift does both: the
    // turn and the start of the next fold, Peter 20 Sep); it still lands inside the transition, before the incoming half arrives.
    const sL=stepped?hf*(1-dr):0, winL=stepped?[sL, hf+a*(1-hf)]:[0,1], winF=stepped?[sL+(1-a)*(1-sL), 1]:[1-a,1];   // the follower (the half at the back) starts early with drift too, staggered behind the leader by the same fraction — it turns from the crease through the hold rather than waiting for the transition (Peter, 20 Sep); it still lands last
    const swing = stepped
      ? (w)=>easeFn(clamp((x-w[0])/Math.max(1e-6,w[1]-w[0]),0,1))
      : (w)=>{ const f=clamp((x-w[0])/Math.max(1e-6,1-w[0]),0,1), m=0.35+0.65*dr; return easeFn(f)*(1-m)+f*m; };   // continuous: the leading half moves through the WHOLE step and later halves run a shorter window to the same end, under a linear floor so the card never comes to rest at a boundary
    const rev=(s.direction==="reverse"), leadL=((nn%2===0)!==rev), sgn=rev?-1:1;   // two-sided: the leader is the panel on the leading side (left going forward, right in reverse) — it alternates because the panels swap sides every step
    const img=k=>{ const v=rev?-k:k; return ((v%N)+N)%N; };   // image for face k; reverse walks the images backwards as well as folding from the other side
    const pL=swing(winL), pF=swing(winF);
    const sc=s.cardSize, an=animState(0,now), r=applyAnim(an.type,an.variant,an.e,{px:0,py:0,pz:0,sc:sc,op:1,rz:0});
    const shade=clamp(s.foldShade==null?0.35:s.foldShade,0,1); let changed=false;
    for(let i=0;i<P;i++){ const m=cards[i]; let th, lead=false, under=false, vis, hid;
      if(!three){ lead=((i===0)===leadL); th=sgn*(Math.PI*nn+delta+(Math.PI-D0)*(lead?pL:pF));   // the hold's rigid turn, then the eased swing covers the rest of the half-turn
        const q=Math.floor(Math.abs(th)/Math.PI+0.5); vis=img(q); hid=img(q+1); }   // q = half-turns nearest: the face toward the camera shows image q, the hidden face is already dressed for q+1
      else {
        // three-sided: a single half on one side and a stack of two on the other, flush — at rest the card is ONE flat plane.
        // Each step the single folds over the top onto the stack (its back carries that side of the next image), the stack's
        // bottom swings round behind to be the new single, and the stack's top holds and is covered. Three surfaces in the
        // move, nothing doubled, two sides at rest. A panel's half-turns h = 2 per cycle + 1 while stacked; reverse puts the
        // single on the right and turns the other way. With drift every half turns with the card through the hold, the
        // covered top and the bottom included, so nothing at the back ever stops; the bottom carries on round from there.
        const c=nn+i, role=c%3, cyc=Math.floor(c/3), h=2*cyc+(role>=1?1:0);
        const sw=role===0?(delta+(Math.PI-D0)*pL):(role===1?delta:(D0+delta+(Math.PI-2*D0)*pF));   // every half rides the drift turn (delta), the bottom included — held still through the hold it read as 'the card at the back stops' (Peter, 20 Sep); its eased swing covers what is left of its half-turn
        th=sgn*(Math.PI*(h+(rev?1:0))+sw); lead=(role===0); under=(role===2);
        const he=Math.floor(Math.abs(th)/Math.PI+0.5)-(rev?1:0), stacked=(he%2!==0), ce=stacked?3*((he-1)/2)+1:3*(he/2), ne=ce-i;   // effective role from the half-turns actually completed, so a face is re-dressed only once it has turned away
        vis=img(ne); hid=img(stacked?ne+2:ne+1); }   // the face toward the camera shows the step's image; the hidden face is dressed for the step this panel next surfaces on (single: +1, stacked: +2)
      m.position.set(r.px,r.py,r.pz); m.scale.set(r.sc*s.aspect,r.sc,1);
      [m.material,m.userData.back.material].forEach(mt=>{ const po=lead?-2:(under?2:0); mt.polygonOffset=po!==0; mt.polygonOffsetFactor=po; mt.polygonOffsetUnits=po; });   // coplanar halves resolve in the depth buffer, never by moving the geometry (a z-lift opened a hairline along the hinge): the landing leader wins, the stack's bottom loses — window-space, so the logical top wins from either side of the card
      _eF.set(0,th,0); m.quaternion.setFromEuler(_eF); if(r.rz){ _eT.set(0,0,r.rz); _qT.setFromEuler(_eT); m.quaternion.premultiply(_qT); }   // fold about the hinge FIRST, then the entrance roll about the card centre (all panels share that origin, so they stay joined)
      _vT.set(0,0,1).applyQuaternion(m.quaternion).applyQuaternion(outer.quaternion); const nz=_vT.z, frontToward=(nz>=0);   // which physical face is toward the camera AFTER the fold and the pose — the step's image goes on that face, the next image on the other. So a card posed round past 90° still reads as ONE card printed with the current image on both sides, instead of exposing the hidden next-image faces
      const fi=frontToward?vis:hid, bi=frontToward?hid:vis;
      if(meta[i].fi!==fi||meta[i].bi!==bi){ meta[i].fi=fi; meta[i].bi=bi; meta[i].ci=vis; changed=true; }
      const kS=1-shade*(1-Math.abs(nz)); m.material.color.setScalar(kS); m.userData.back.material.color.setScalar(kS);   // turning edge-on to the camera darkens the panel, so the fold reads as a surface catching light rather than a texture swap
      m.material.opacity=clamp(r.op,0,1); m.renderOrder=lead?2:(under?0:1); }
    if(changed)retexture();
  }
  // hero: one centred card handing off to the next image. Two cards trade roles each step: the leaving card moves
  // from rest by +f, the arriving one from -f to rest, on every channel at once (rotate about a pivot, push, scale,
  // fade). Flip = rotate 180 about the centre (single-sided, so each culls past edge-on); Turn = 90 about the back
  // edge (a cube). Overshoot is a back-out on the eased progress, so both cards settle past rest and return.
  const _hAx=new THREE.Vector3(); let _hB=null;
  const _hK={A:-1,K:0};   // overshoot calibration: the K whose curve peaks exactly A past the mark, solved once per value
  function heroK(A){ if(A===_hK.A)return _hK.K; const pk=K=>{ let m=0; for(let i=1;i<200;i++){ const E=i/200, x=E+K*E*E*Math.pow(1-E,0.75); if(x>m)m=x; } return m-1; };
    let lo=0,hi=40; for(let k=0;k<24;k++){ const mid=(lo+hi)/2; if(pk(mid)<A)lo=mid; else hi=mid; } _hK.A=A; _hK.K=(lo+hi)/2; return _hK.K; }
  function placeHero(now,det){ if(cards.length<2)return;
    const N=Math.max(1,Math.round(s.frames||1)), hold=s.continuous?0:(s.hold||1), trans=Math.max(0.05,s.transition||0.6), period=hold+trans;
    const tB=behClock*(s.pace||1), enter=!!s.heroOnce&&N===1; let nn=Math.floor(tB/period), pp=clamp((tB-nn*period-hold)/trans,0,1);
    if(enter){ nn=0; pp=clamp(tB/trans,0,1); }   // one image, Once: the frame starts empty and the card makes its move in from nothing, straight away
    else if(s.heroOnce){ const moves=Math.max(1,N-1); if(nn>=moves){ nn=moves-1; pp=1; } }   // Once: step through the images a single time (one move for one image) and rest on the last
    let E=easeFn(pp); const ov=clamp(s.heroOvershoot||0,0,1);
    if(ov>0){ const A=ov*0.2*clamp(Math.sqrt(1.2/trans),0.6,1.4); E+=heroK(A)*E*E*Math.pow(1-E,0.75); }   // overshoot rides the ease itself: the card passes the mark still moving, peaks about A past (a share of the distance, more on a quicker move) and settles back as the ease's tail runs out, landing soft
    const cur=((nn%N)+N)%N, nxt=(cur+1)%N, oi=((nn%2)+2)%2, ii=1-oi;
    let changed=false; if(meta[oi].ci!==cur){ meta[oi].ci=cur; changed=true; } if(meta[ii].ci!==nxt){ meta[ii].ci=nxt; changed=true; }
    if(changed)retexture();
    const dv=String(s.heroDir||""); let dX=(/right/.test(dv)?1:0)-(/left/.test(dv)?1:0); let dY=(/up/.test(dv)?1:0)-(/down/.test(dv)?1:0); if(!dX&&!dY)dX=-1;   // Direction: one of left/right and/or one of up/down, so two make a diagonal
    const av=String(s.heroAxes||""), hasA=/[xyz]/.test(av), aX=hasA?/x/.test(av):!!dY, aY=hasA?/y/.test(av):!!dX, aZ=/z/.test(av);   // Axis: X tumbles, Y turns like a door, Z spins flat; unset = follow Direction
    _hAx.set(aX?(dY<0?1:-1):0, aY?(dX>0?1:-1):0, aZ?(dX>0?-1:1):0); if(_hAx.lengthSq()<1e-6)_hAx.set(0,-1,0); _hAx.normalize();   // Direction sets which way each axis turns (up, left, anticlockwise when it has no say)
    const sz=s.cardSize, th=(s.heroRot?Math.abs(s.heroAngle||0):0)*D2R, mx=_hAx.y, my=-_hAx.x, mL=Math.hypot(mx,my);   // (mx,my): the in-plane way the turn carries the card
    const dp=(aZ||mL<1e-3)?0:clamp(s.heroPivot||0,0,1)*0.5*sz*(Math.abs(mx)*s.aspect+Math.abs(my))/mL/Math.tan(clamp(th,0.5,2.7)/2);   // a turn is a prism: the pivot sits at the apothem for the angle (90 = cube, 120 = three faces), at the card's reach along the carry, so neighbouring faces share an edge; a Z spin has no prism
    const pl=s.heroPush?(s.heroPushDist||0)*sz:0;
    const sa=s.heroScale?(s.heroScaleDir==="down"?-1:1)*(s.heroScaleAmt||0):0, F=clamp(s.heroFade||0,0,1), Ec=clamp(E,0,1);
    const cube=!!s.heroRot&&dp>0, Ek=(s.heroRot&&th>Math.PI+1e-3)?(th-Math.PI/2)/th:0.5, cutIn=E>=Ek;   // Ek: where the image cuts. Mid-move, or past a half turn at the LAST edge-on before landing, so a spin shows the old image (front, then back) until it comes round   // one image on screen at a time: the image cuts at the middle of the move (Peter, 29 Sep 2026); only a cube turn shows both, its two faces are one object
    const bendK=(s.heroRot&&!cube)?(s.cardBend||0)*Math.pow(Math.sin(pp*Math.PI),1.4):0;   // flips only: a bowed cube face leaves the shared edge and the faces cross
    const joined=cube;
    const fo=joined?1-F*Ec:1-F*clamp(Ec/Ek,0,1), fi=joined?1-F*(1-Ec):1-F*clamp((1-Ec)/(1-Ek),0,1);   // Fade: a crossfade on the cube, else a dip through the cut
    const shade=clamp(s.heroShade||0,0,1), cs=cube?Math.max(0.02,1+sa*Math.sin(Math.PI*Ec)):1;   // a cube is one rigid object: both faces share one size that swells (or pulls back) through the turn and is 1 at rest, so the edge stays joined
    for(let k=0;k<2;k++){ const m=cards[k===0?oi:ii], f=cube?(k===0?E:E-1):(k===0?E/Ek:(E-Ek)/(1-Ek)-1);   // cut moves: each card owns its half of the move, so the leaving card travels the full Distance out and the new one arrives from the full Distance on the other side (the jump sits at the cut, edge-on on a flip)
      m.visible=enter?(k===1&&pp>0):joined?(k===0?pp<1:pp>0):(k===0?(pp<1&&!(pp>0&&cutIn)):(pp>0&&cutIn));
      _qT.setFromAxisAngle(_hAx,cube?th*f:th*(k===0?E:E-1));   /* the flip is one continuous turn shared by the two cards */
      m.userData.heroBack=!cube&&k===0&&th>Math.PI/2+1e-3;   /* the leaving card shows its back while it faces away */
      _vT.set(0,0,dp*cs).applyQuaternion(_qT); const ox=_vT.x, oy=_vT.y, oz=_vT.z-dp*cs;
      const an=animState(0,now), r=applyAnim(an.type,an.variant,an.e,{px:ox+dX*s.aspect*pl*f, py:oy+dY*pl*f, pz:oz+(k===0&&!joined?0.002:0), sc:cube?sz*cs:Math.max(0.02,sz*(1+sa*f)), op:k===0?fo:fi*(enter?clamp(2*E,0,1):1), rz:0});   /* entering from nothing also fades up over the first half */
      m.position.set(r.px,r.py,r.pz); m.scale.set(r.sc*s.aspect,r.sc,1);
      m.quaternion.copy(_qT); { const t=cardTiltFor(0); if(r.rz){ _eT.set(0,0,r.rz); m.quaternion.multiply(_qT.setFromEuler(_eT)); } if(t&&(t.x||t.y||t.z)){ _eT.set(t.x,t.y,t.z); m.quaternion.multiply(_qT.setFromEuler(_eT)); } }
      { const g2=m.geometry, pa=g2.attributes.position, base=g2.userData.flat||(g2.userData.flat=pa.array.slice());
        if(bendK){ const px=clamp(s.heroBendX||0,-0.5,0.5)*s.aspect, py=clamp(s.heroBendY||0,-0.5,0.5), n=pa.count; let mean=0;   // Bend from: a soft bump centred on the chosen point (centre bulges, a corner lifts like a page), mean-recentred so the card never drifts in depth
          if(!_hB||_hB.length<n)_hB=new Float32Array(n);
          const md=s.heroBendMode;   // h / v: the classic bow across the width or down the height; point: a soft bump from the chosen point
          for(let vi=0;vi<n;vi++){ const bx=base[vi*3], by=base[vi*3+1]; let b; if(md==='point'){ const ddx=bx*s.aspect-px, ddy=by-py; b=Math.exp(-(ddx*ddx+ddy*ddy)/0.7); } else { const u=md==='v'?by:bx; b=0.25-u*u; } _hB[vi]=b; mean+=b; } mean/=n;
          const kz=bendK*1.05*(k===0?1:-1);   // the arriving card is the same card turned over, so its bow faces the other way
          const nz=s.heroBendMode==='point'?0.5/Math.max(0.05,1-mean):1.9;   // the dot always lifts by the same amount wherever it sits; the bows keep their signed-off strength   // the dot always lifts by the same amount wherever it sits
          for(let vi=0;vi<n;vi++)pa.setXYZ(vi,base[vi*3],base[vi*3+1],base[vi*3+2]+kz*nz*(_hB[vi]-mean)); pa.needsUpdate=true; m.userData.bent=1; }
        else if(m.userData.bent){ for(let vi=0;vi<pa.count;vi++)pa.setXYZ(vi,base[vi*3],base[vi*3+1],base[vi*3+2]); pa.needsUpdate=true; m.userData.bent=0; } }
      _vT.set(0,0,1).applyQuaternion(m.quaternion).applyQuaternion(outer.quaternion); const kS=1-shade*(1-Math.abs(_vT.z)); m.material.color.setScalar(kS); if(m.userData.back)m.userData.back.material.color.setScalar(kS);   // edge-on darkens, so a turn reads as a surface catching light
      m.material.opacity=clamp(r.op,0,1); m.renderOrder=k===0?2:1; }

  }
  // universe: one two-sided image card turning on its own centre axis, with brand layers pinned round it on a rig (UNIVERSE_BRIEF).
  // Card 0 is the front face and card 1 the back, set half a turn round the same axis, so a flip lands upright. Each time the
  // card turns over, the hidden face has already been given the next image. The Core draws the card only: it works out where
  // each pinned layer sits on screen (uniLayers) and the host draws them under and over this canvas with its own layer renderers.
  // Angle, rig, image and bend are pure functions of the clock inside a segment. A live change of motion starts a new segment
  // and blends into it over U_BLEND seconds; a deterministic render is one segment from t = 0.
  const U_BLEND=1.0, U_UNIT=1.25;   // U_UNIT: the brief's distances are written for a card 1.25 high
  let U=null, uTargets=[], uEdit=false, uShow=null, _uB=null;   // uShow: while a layer is edited, the image the card holds (its set is the one being edited)
  const _uQ=[0,1,2,3,4,5].map(()=>new THREE.Quaternion()), _uV=new THREE.Vector3(), _uN=new THREE.Vector3(), _uA=new THREE.Vector3(), _uE=new THREE.Euler(), _uX=new THREE.Vector3(), _uY=new THREE.Vector3(), _uW=new THREE.Vector3(), _uZ=new THREE.Vector3(), _uCam={cd:CAM_DIST,th:1,asp:1};
  function uEase(x){ x=clamp(x,0,1); return x*x*x*(x*(x*6-15)+10); }
  function uParams(det){ const dv=(uEdit&&!det)?"none":String(s.uniDir||"right"), push=/push-in/.test(dv)?1:/push-out/.test(dv)?-1:0, h=(/right/.test(dv)?1:0)-(/left/.test(dv)?1:0), v=(/down/.test(dv)?1:0)-(/up/.test(dv)?1:0), L=Math.hypot(h,v)||1, step=!!s.uniStep;
    const P={ h, v, ax:(h||v)?v/L:0, ay:(h||v)?h/L:1, still:!h&&!v&&!push, push, step, diag:!!h&&!!v, half:step&&(!!h)!==(!!v), w:clamp(+s.uniSpeed||0,1,100)/100*2.2, move:clamp(+s.uniTrans||2,0.3,6), hold:clamp(+s.uniHold||1.8,0.1,8), drift:clamp(+s.uniDrift||0,0,100)/100, ov:clamp(+(s.uniOverlap==null?40:s.uniOverlap),0,80)/100 };
    P.key=[h,v,push,P.ov,step?1:0,P.w,P.move,P.hold,P.drift,(uEdit&&!det)?1:0].join("|"); return P; }
  function uStepAt(P,t){ const C=P.move+P.hold, k=Math.floor(t/C), pp=clamp((t-k*C)/P.move,0,1); return { k, pp, e:easeFn(pp) }; }
  // Step = a transition then a hold. Drift is a slow constant turn that carries on through the hold (up to 40 degrees across it);
  // the transition adds an eased burst sized so every cycle is exactly one flip (or one full turn on a diagonal) and the card
  // passes face-on at the middle of every hold.
  function uTheta(P,t){ if(P.still||P.push)return 0; if(!P.step)return P.w*t;
    const TURN=P.half?Math.PI:2*Math.PI, C=P.move+P.hold, vd=Math.min(P.drift*(40*D2R)/P.hold,0.5*TURN/C), st=uStepAt(P,t); return vd*t+(TURN-vd*C)*(st.k+st.e)+vd*P.hold/2; }
  // The rig the layers ride. Continuous and diagonal steps: rigid with the card. Straight flips: the card's angle plus half a
  // turn per flip on the same easing, so the layers make one circuit per flip and are locked to the card through every hold.
  function uRig(P,t){ const th=uTheta(P,t); if(P.still||P.push||!P.step||P.diag)return th; const st=uStepAt(P,t); return th+Math.PI*(st.k+st.e); }
  function uFlips(th){ return Math.floor((th-((U&&U.phi)||0)+Math.PI/2)/Math.PI); }   // U.phi: how far the pose and the camera's angle move the edge-on moment. The hidden image must change when the card is edge-on to the CAMERA, not to the un-posed axis: with Pose tilt the swap showed mid-turn (Peter, 23 Nov 2026)
  function uPhi(P){ if(!U)return 0; const q=U.qo||(U.qo=new THREE.Quaternion()), v=U.vv||(U.vv=new THREE.Vector3()); outer.updateMatrixWorld(true); outer.getWorldQuaternion(q); outer.getWorldPosition(v); v.subVectors(camera.position,v).applyQuaternion(q.invert()); return Math.atan2(P.ay*v.x-P.ax*v.y,v.z); }   // the card's normal is cos(th)·z + sin(th)·(axis×z); it is side-on to the eye where that is square to the line of sight   // +1 each time the card goes edge-on and shows its other side
  // Hero's bend: the card flexes through each move and rests flat. On straight flips the sign alternates in the card's own space,
  // so the flex reads the same on screen every time. Continuous holds a fixed curve; Still is flat.
  function uBendK(P,t){ if(P.still||P.push)return 0; if(!P.step)return 1; const st=uStepAt(P,t), k=Math.pow(Math.sin(st.pp*Math.PI),1.4); return (P.half&&(st.k%2))?-k:k; }
  function uPeriod(P,N){ if(P.still)return 0; if(P.push)return N*(P.step?P.move+P.hold:uPushC(P)); if(!P.step)return (N%2?2*N:N)*Math.PI/P.w;   // continuous: whole turns that cover the bank
    return (P.half?N:(N%2?N:N/2))*(P.move+P.hold); }   // step: one image per flip, two per diagonal turn, back on the first
  function uBendCard(m,k,P,bK,sz,W,tn){ const g2=m.geometry, pa=g2.attributes.position, base=g2.userData.flat||(g2.userData.flat=pa.array.slice()), n=pa.count;
    if(!bK){ if(m.userData.bent){ for(let vi=0;vi<n;vi++)pa.setXYZ(vi,base[vi*3],base[vi*3+1],base[vi*3+2]); pa.needsUpdate=true; m.userData.bent=0; } return; }
    if(!_uB||_uB.length<n)_uB=new Float32Array(n);
    const md=s.heroBendMode, asp=s.aspect||1, px=clamp(s.heroBendX||0,-0.5,0.5)*asp, py=clamp(s.heroBendY||0,-0.5,0.5), sx=tn?sz:W, sy=tn?W:sz; let mean=0;
    for(let vi=0;vi<n;vi++){ let cx=base[vi*3], cy=base[vi*3+1];
      if(k===1){ const vx=cx*sx, vy=cy*sy, d=2*(P.ax*vx+P.ay*vy); cx=(d*P.ax-vx)/W; cy=(d*P.ay-vy)/sz; }   // the back face sits on the same sheet: read the curve where this vertex lies on the card
      let b; if(md==="point"){ const ddx=cx*asp-px, ddy=cy-py; b=Math.exp(-(ddx*ddx+ddy*ddy)/0.7); } else { const q=md==="v"?cy:cx; b=0.25-q*q; } _uB[vi]=b; mean+=b; } mean/=n;
    const kz=bK*1.05*(k===0?1:-1), nz=md==="point"?0.5/Math.max(0.05,1-mean):1.9;   // Hero's strengths
    for(let vi=0;vi<n;vi++)pa.setXYZ(vi,base[vi*3],base[vi*3+1],base[vi*3+2]+kz*nz*(_uB[vi]-mean)); pa.needsUpdate=true; m.userData.bent=1; }
  // Push: the card rides straight at the camera (or away from it) and never turns. Its size runs on an exponential from a quarter of
  // rest size to four times it, rest in the middle, so the move feels like a steady dolly. At the cut, four times rest, it fades out
  // over 0.1 s (3 frames at 30fps) while the next copy, carrying the next image, fades in at a quarter size and comes on. Push away is
  // the same run backwards: the next copy arrives from behind the camera. Image n lives on card n mod 2, so a card is only ever
  // given its next image while it is hidden. The layers ride the card's depth, so near ones grow faster and fly past the camera.
  const U_PUSH=Math.log(4), _uD=new THREE.Vector3(), _uQi=new THREE.Quaternion(), _uS=new THREE.Quaternion(), _uK=new THREE.Vector3(0,0,1), _uAx=new THREE.Vector3(), _uX1=new THREE.Vector3(), _uY1=new THREE.Vector3();
  // A diagonal turn lands the card on its side. It is one card, so the back face is the same shape as the front: the back image is the whole
  // picture laid the long way down the card, on its side to the camera, never cropped to a sideways card (Peter, 25 Nov 2026: flip as before, no twist)
  const uTw=P=>(P.ax*P.ay>0?1:-1);
  const uPose=(P,a,out)=>{ _uAx.set(P.ax,P.ay,0); return out.setFromAxisAngle(_uAx,a); };
  const uBack=(P,out)=>{ _uAx.set(P.ax,P.ay,0); out.setFromAxisAngle(_uAx,Math.PI); if(P.diag&&!P.push)out.multiply(_uS.setFromAxisAngle(_uK,-uTw(P)*Math.PI/2)); return out; };   // the back face's place on the card
  function uPushC(P){ return Math.PI/Math.max(0.01,P.w); }   // continuous: one push takes as long as a flip at the same speed
  function uApex(){ let best=-1, bp=0.5; for(let i=1;i<64;i++){ const p=i/64, d=easeFn(p+1/128)-easeFn(p-1/128); if(d>best){ best=d; bp=p; } } return clamp(easeFn(bp),0.15,0.85); }   // how far through the eased move its fastest moment falls
  function uPushU(P,t){ if(!P.step)return t/uPushC(P)+0.5; const C=P.move+P.hold, vd=Math.min(P.drift*0.25/P.hold,0.5/C), st=uStepAt(P,t), ea=uApex(), g=st.e<ea?0.5*st.e/ea:0.5+0.5*(st.e-ea)/(1-ea); return vd*t+(1-vd*C)*(st.k+g)+0.5+vd*P.hold/2; }   // step: rest to the cut over the first part of the ease and far to rest over the rest, so the cut lands on the curve's fastest moment (Peter, 24 Nov 2026)   // u: whole pushes since the start; rest at .5, the cut at each whole number. Drift keeps the card creeping on through the hold (up to a quarter of a push across it), passing rest at the middle of the hold, as a turn's drift does (Peter, 24 Nov 2026)
  function uPushIm(sg,t,N){ const P=sg.P, md=a=>((a%N)+N)%N, u=uPushU(P,t), n=Math.floor(u), f=u-n, du=(uPushU(P,t+0.01)-u)/0.01, w=clamp(0.1*(s.pace||1)*du,1e-4,0.4);
    // Overlap: the next copy sets off before the cut, deeper in the distance, so it is already on its way while this one flies out
    // (with orbit the outgoing copy leaves the frame before its cut, which left an empty beat). It fades up over the first 60% of its lead.
    const ov=P.ov, lead=Math.max(ov,w/2), nx=f>=1-lead, pv=!nx&&!ov&&f<w/2, nb=nx?n+1:n-1, fb=nx?f-1:f+1, aOf=x=>ov>0?clamp((x+ov)/(0.6*ov),0,1)*(x<1?1:0):clamp((x+w/2)/w,0,1)*clamp((1+w/2-x)/w,0,1),   /* with Overlap the next copy is already up, so the cut is a cut; without it, the 3-frame fade */ ka=((n%2)+2)%2, kb=1-ka; let ch=false;
    const ia=md(sg.base+n), ib=md(sg.base+nb); if(meta[ka].ci!==ia){ meta[ka].ci=ia; ch=true; } if(meta[kb].ci!==ib){ meta[kb].ci=ib; ch=true; } if(meta[1].turned){ meta[1].turned=false; ch=true; } if(ch)retexture();
    U.pu={ ka, kb, fa:f, fb, aa:aOf(f), ab:(nx||pv)?aOf(fb):0 }; U.im={ sg, f0:sg.base+n, f1:sg.base+n+1, t }; }
  function placeUniverse(now,dt,det){ if(cards.length<2)return;
    const P=uParams(det), pace=s.pace||1, N=Math.max(1,Math.round(s.frames||1)), qw=s._qw||(r=>r), sz=s.cardSize||4, W=sz*(s.aspect||1), u=sz/U_UNIT, dtt=dt>0?dt:0;
    if(!U)U={ now:null, old:null, b:1, frozen:false, fc:new THREE.Quaternion(), fr:new THREE.Quaternion(), qv:new THREE.Quaternion(), qr:new THREE.Quaternion(), key:"", det:false, still:P.still?1:0, edit:0, bk:0, b0:0, any:false, cur:{}, out:[] };
    if(det){ if(!U.det||!U.now||U.key!==P.key){ U.now={P,c0:0,base:0}; U.old=null; U.b=1; U.key=P.key; U.det=true; } }
    else if(!U.now||U.det){ U.now={P,c0:behClock,base:0}; U.old=null; U.b=1; U.key=P.key; U.det=false; }
    else if(P.key!==U.key){ const o=U.now, thO=uTheta(o.P,Math.max(0,behClock-o.c0)*pace), back=Math.cos(thO-(U.phi||0))<0;
      if(U.b<1){ U.fc.copy(U.qv); U.fr.copy(U.qr); U.frozen=true; U.old=null; }   // a change in mid-blend: carry on from the pose on screen
      else { U.frozen=false; U.old={P:o.P,c0:o.c0,fix:back}; }   // the old segment keeps running underneath; a showing back face is handed to the front as a half turn
      U.b0=U.bk*(back?-1:1); U.pz0=U.pz||0; U.now={P,c0:behClock,base:U.im?((Math.cos(thO-(U.phi||0))>=0?U.im.f0:U.im.f1)-(Math.cos(U.phi||0)>=0?0:1)):o.base+uFlips(thO)}; U.b=0; U.key=P.key; }   // the new segment starts on the image you can see
    const sg=U.now, t=Math.max(0,behClock-sg.c0)*pace, th=uTheta(sg.P,t), qc=_uQ[0], qr=_uQ[1]; U.phi=uPhi(sg.P);
    uPose(sg.P,th,qc); uPose(sg.P,uRig(sg.P,t),qr);
    let bend=(+s.cardBend||0)*uBendK(sg.P,t);
    if(!det&&U.b<1){ U.b=Math.min(1,U.b+dtt/U_BLEND); const e=uEase(U.b), qa=_uQ[2], qb=_uQ[3];
      if(U.frozen||!U.old){ qa.copy(U.fc); qb.copy(U.fr); }
      else { const o=U.old, tO=Math.max(0,behClock-o.c0)*pace; uPose(o.P,uTheta(o.P,tO),qa); if(o.fix)qa.multiply(uBack(o.P,_uQ[5])); uPose(o.P,uRig(o.P,tO),qb); }
      qc.copy(qa.slerp(qc,e)); qr.copy(qb.slerp(qr,e)); bend=U.b0+(bend-U.b0)*e; }
    // images: the face you can see has the current image, the hidden face the next
    // Each side has the image its own turn has reached, and takes it only while the camera cannot see that side. With Free orbit the camera goes round the card too,
    // so counting edge-on moments would skip images each lap (Peter, 23 Nov 2026: orbit and pan on Universe). A fresh start or a jump in time falls back to the count.
    if(sg.P.push)uPushIm(sg,t,N); else { const md=a=>((a%N)+N)%N, h0=Math.floor((th+Math.PI/2)/Math.PI), see0=Math.cos(th-U.phi)>=0, seq=U.im&&U.im.sg===sg&&(!det||(t>=U.im.t&&t-U.im.t<0.25*Math.max(1,pace)));
      if(!seq){ const h=uFlips(th), vis=((h%2)+2)%2; U.im={sg,f0:sg.base+h+(vis===0?0:1),f1:sg.base+h+(vis===1?0:1),t}; }
      else if(see0)U.im.f1=sg.base+2*Math.floor(h0/2)+1; else U.im.f0=sg.base+2*Math.ceil(h0/2);
      U.im.t=t; const i0=(uEdit&&!det&&uShow!=null)?md(uShow):md(U.im.f0), i1=md(U.im.f1); let ch=false;
      if(meta[0].ci!==i0){ meta[0].ci=i0; ch=true; } if(meta[1].ci!==i1){ meta[1].ci=i1; ch=true; }
      if(meta[1].turned){ meta[1].turned=false; ch=true; }   // the back face keeps the image whole, turned a quarter on the card (uBack), never cropped sideways
      if(ch)retexture(); }
    // float: with no turn the card drifts and sways a few degrees; every layer bobs on its own phase (wider when still)
    U.still+=((sg.P.still?1:0)-U.still)*(det?1:1-Math.exp(-dtt/0.8)); U.edit+=(((uEdit&&!det)?1:0)-U.edit)*(det?1:1-Math.exp(-dtt/0.4));
    const fA=clamp(+s.uniFloat||0,0,100)/100, fl=fA*U.still*(1-U.edit), c=behClock;
    _uE.set(Math.sin(c*qw(0.43)+1)*0.06*fl, Math.sin(c*qw(0.37))*0.16*fl, 0); _uQ[4].setFromEuler(_uE); qc.multiply(_uQ[4]); qr.multiply(_uQ[4]);
    const an=animState(0,now), r=applyAnim(an.type,an.variant,an.e,{px:Math.cos(c*qw(0.31))*0.03*fl*u, py:Math.sin(c*qw(0.5))*0.045*fl*u, pz:0, sc:1, op:1, rz:0});
    U.bk=bend; U.qr.copy(qr); uBack(sg.P,_uQ[5]); U.qv.copy(qc); if(Math.cos(th-(U.phi||0))<0)U.qv.multiply(_uQ[5]);
    const pu=sg.P.push?U.pu:null, bE=(!det&&U.b<1)?uEase(U.b):1, pzOf=f=>{ const Lf=U_PUSH*(1-0.8*sg.P.ov), g=f<0.5?-Lf+2*Lf*f:U_PUSH*(2*f-1), S=Math.exp((sg.P.push>0?1:-1)*g);   /* Overlap also closes the gap: the far end of the run comes in towards rest, so the next copy waits nearer behind (Peter, 24 Nov 2026) */ return (CAM_DIST-outer.position.z)*(1-1/S)/((s.viewScale||1)*(s.fitScale||1)); };
    let pzA=pu?pzOf(pu.fa):0; if(!det&&U.pz0!=null&&bE<1)pzA=U.pz0+(pzA-U.pz0)*bE; U.pz=pzA; const pzB=pu?pzOf(pu.fb):0;   // the push runs along the card's own axis, so with orbit or a pose the copies line up as a train you see into. A change of motion eases the card back to (or out from) rest instead of jumping
    for(let k=0;k<2;k++){ const m=cards[k], tn=false, pk=pu?(k===pu.ka?{z:pzA,a:pu.aa}:{z:pzB,a:pu.ab}):null; m.visible=(!pk||pk.a>0.001)&&s.uniHero!==false; m.userData.cardScale=1;   /* the hero can be switched off, leaving the layers alone in space (Peter, 24 Nov 2026) */
      m.position.set(r.px,r.py,r.pz+(pk?pk.z:0)); m.scale.set((tn?sz:W)*r.sc,(tn?W:sz)*r.sc,1); m.quaternion.copy(qc); if(k===1&&!pu)m.quaternion.multiply(_uQ[5]);
      uBendCard(m,k,sg.P,bend,sz,W,tn);
      m.material.color.setScalar(1); m.material.opacity=clamp(r.op*(pk?pk.a:1),0,1); m.renderOrder=0; }
    // layers: fixed offsets on the rig, x and y in half-card units (1 = the card's edge), z in the brief's depth units
    outer.updateMatrixWorld(true);
    const oS=(s.viewScale||1)*(s.fitScale||1)*uNarrow(), fade=clamp(+s.uniFade||0,0,100)/100, amp=fA*(1+U.still*0.8)*(1-U.edit), kL=det?1:1-Math.exp(-dtt*4.5), tanH=Math.tan(CAM_FOV*Math.PI/360), out=U.out, seen={}; out.length=0;
    _uN.set(0,0,1).applyQuaternion(qc).applyQuaternion(outer.quaternion);
    // each layer's own plane, for a host that turns layers with the card: the card's x and y axes in world space. A layer whose back
    // is to the camera is turned half way round the card's axis, as the hero's back face is, so it always reads the right way round
    _uX.set(1,0,0).applyQuaternion(qc).applyQuaternion(outer.quaternion); _uY.set(0,1,0).applyQuaternion(qc).applyQuaternion(outer.quaternion); _uW.crossVectors(_uX,_uY);
    _uZ.set(sg.P.ax,sg.P.ay,0).normalize().applyQuaternion(outer.quaternion); _uCam.cd=CAM_DIST; _uCam.th=tanH; _uCam.asp=camera.aspect||1;
    _uX1.set(1,0,0).applyQuaternion(_uQ[5]).applyQuaternion(qc).applyQuaternion(outer.quaternion); _uY1.set(0,1,0).applyQuaternion(_uQ[5]).applyQuaternion(qc).applyQuaternion(outer.quaternion);   // the back face's own axes
    const uFlipV=(v,b)=>{ const w=b?(v===_uX?_uX1:_uY1):v; return [w.x,w.y,w.z]; };
    // each image can have its own set of layers: a target with sets shows only on those images. In a turn the layers follow the image
    // on the face you can see; in a push each copy carries its own image's set
    // In a turn a layer shows the set of the face it is on, so its words change while it is behind the hero, as that face's image does (Peter, 24 Nov 2026).
    // A layer lying in the card's plane never goes behind, so it crossfades at edge-on instead
    const imA=pu?meta[pu.ka].ci:meta[0].ci, imB=pu?meta[pu.kb].ci:meta[1].ci, onIm=(L,im)=>!Array.isArray(L.sets)||L.sets.indexOf(im)>=0, wCC=uEase((Math.cos(th-(U.phi||0))+0.3)/0.6); _uQi.copy(qc).invert();
    for(const L of uTargets){ const id=String(L.id), tx=(+L.x||0)*W/2, ty=(+L.y||0)*sz/2, tz=(+L.z||0)*u; let cu=U.cur[id]; seen[id]=1;
      if(!cu){ const k0=(det||!U.any)?1:0.6; cu=U.cur[id]={x:tx*k0,y:ty*k0,z:tz*k0,a:(det||!U.any)?1:0}; }
      else if(det||L.hold){ cu.x=tx; cu.y=ty; cu.z=tz; if(det)cu.a=1; }
      else { cu.x+=(tx-cu.x)*kL; cu.y+=(ty-cu.y)*kL; cu.z+=(tz-cu.z)*kL; }
      if(!det)cu.a=Math.min(1,cu.a+dtt/0.7);
      const ph=+L.ph||0, sp=0.75+((+L.slot||0)%3)*0.12;
      _uV.set(cu.x,cu.y,cu.z).applyQuaternion(qr);
      _uV.y+=Math.sin(c*qw(0.9*sp)+ph)*0.035*amp*u; _uV.x+=Math.cos(c*qw(0.62*sp)+ph*1.7)*0.03*amp*u;
      _uV.applyQuaternion(outer.quaternion);
      // under and over: a layer is over the image when it is on the camera's side of the image's plane and not deep in the back half of its circuit
      const side=_uV.dot(_uN)*(_uN.z<0?-1:1), over=uEase((side+0.03*u)/(0.06*u))*uEase((_uV.z+0.3*u)/(0.2*u)), op=(1-fade*0.95*uEase((0.2*u-_uV.z)/(1.2*u)))*clamp(r.op,0,1);
      const bx=_uV.x, by=_uV.y, bz=_uV.z;   // a pushed layer rides its copy's depth; while two copies are up, the layer is painted once for each (the second marked ghost)
      const emit=(pz,al,ghost,im)=>{ _uV.set(bx,by,bz); if(pu){ _uA.set(0,0,pz).applyQuaternion(outer.quaternion); _uV.add(_uA); }
      const wx=outer.position.x+_uV.x*oS, wy=outer.position.y+_uV.y*oS, wz=outer.position.z+_uV.z*oS, hh=tanH*Math.max(0.5,CAM_DIST-wz), pa=pu?al*clamp((CAM_DIST-wz-0.35)/0.5,0,1):al;   // pa: fades with its copy, and out as it reaches the camera
      out.push({ id:L.id, ghost, im, x:0.5+wx/(2*hh*(camera.aspect||1)), y:0.5-wy/(2*hh), k:u*oS/(2*hh), s:uEase(cu.a), op:op*pa, over, z:wz, wx, wy, ...(()=>{ const bf=_uW.x*(camera.position.x-wx)+_uW.y*(camera.position.y-wy)+_uW.z*(camera.position.z-wz)<0; return { ex:uFlipV(_uX,bf), ey:uFlipV(_uY,bf), cam:_uCam }; })() }); };
      if(pu){ if(onIm(L,imA))emit(pzA,pu.aa,false,imA); if(pu.ab>0.001&&onIm(L,imB))emit(pzB,pu.ab,true,imB); }
      else { const inA=onIm(L,imA), inB=onIm(L,imB), d=_uD.set(cu.x,cu.y,cu.z).applyQuaternion(qr).applyQuaternion(_uQi).z, ad=s.uniHero===false?0:clamp(Math.abs(d)/(0.15*u),0,1),   /* with no hero there is nothing to hide behind, so every layer crossfades at edge-on */ w=(d>=0?1:0)*ad+wCC*(1-ad);   // w: how much of the front face's set
        if(inA&&inB)emit(0,1,false,w>=0.5?imA:imB); else { if(inA&&w>0.001)emit(0,w,w<0.5,imA); if(inB&&w<0.999)emit(0,1-w,w>=0.5,imB); } } }   // x, y: frame fractions; k: frame heights per brief unit at this depth
    for(const id in U.cur)if(!seen[id])delete U.cur[id];
    if(uTargets.length)U.any=true; }
  // portal: a perpetual nested zoom. Image i lives on card i mod 3 and grows exponentially about one anchor point
  // (positionStart) from a thumbnail to the frame and beyond, with image i+1's thumbnail nested inside it at the same
  // anchor. Its life is measured in u = fills of the frame: it appears at u=0 (thumbnail), fills the frame at u=1,
  // is covered by the next image at uc, and hands its card on at us. Reverse mirrors u, so the front image shrinks
  // back into the thumbnail while the larger one behind it takes over. Everything is a function of behClock, so a
  // deterministic render and the live loop agree and the loop joins after N images.
  let _portalPerm=null;
  const PORTAL_ROAM_W=0.3;   // Roam: the anchor wanders a slow figure of eight round the frame, one lap in about 21 s (snapped to whole laps in a deterministic render), reaching both side edges and the top and bottom
  const PORTAL_THUMB=0, PORTAL_DRIFT=0.3;   // the image grows from nothing (so in Reverse it shrinks to nothing, no fade needed; Peter, 21 Oct 2026); how much of the growth is a steady drift (the rest rides the brand ease), so the image keeps creeping outward once it is the background instead of stopping dead at the frame
  function portalTiming(){ const T=2.4/Math.max(0.05,s.portalSpeed||1), P=T*(0.5+0.5*clamp(s.portalStagger==null?0.5:s.portalStagger,0,1)); return {T,P}; }   // T: seconds from thumbnail to frame; P: seconds between one image starting and the next. P/T stays within 0.5-1 so three cards always cover the live images
  function portalScale(u){ return PORTAL_THUMB+(1-PORTAL_THUMB)*((1-PORTAL_DRIFT)*easeFn(clamp(u,0,1))+PORTAL_DRIFT*Math.max(0,u)); }   // thumbnail at u=0, exactly the frame at u=1 (the ease has landed, only the drift goes on), so an image covers the frame from u=1 onward
  function placePortal(now,det){ if(cards.length<3)return;
    const N=Math.max(1,Math.round(s.frames||1)), {T,P}=portalTiming(), tB=behClock*(s.pace||1), iNew=Math.floor(tB/P), rev=s.direction==="reverse";
    const us=3*P/T, uc=1+P/T, fo=Math.max(0.001,Math.min(0.15,us-uc)), fi=0.02;   // us: card handed on; uc: covered by the next image; fo/fi: fade lengths, out past the cover (only ever seen when the component is posed smaller than the frame) and a very short one at the point, so the last speck never pops
    const S=(s.fitScale||1), A=s.aspect||1; let HH=CAM_HALF_H/S, HW=HH*(camera.aspect||1);
    const fa=opts.frameAspect; if(fa>0){ if(HW/HH>fa)HW=HH*fa; else HH=HW/fa; }   // a host that reflows a composition into another shape (a bento cell) passes the authored frame aspect, so the nest keeps the box it was designed in instead of stretching to the new frame
    const cover=(A>=HW/HH)?[2*HH*A,2*HH]:[2*HW,2*HW/A];   // the frame-filling card: the Cards aspect covers the frame, so a full image never shows the frame around it
    let ax=clamp(s.portalX==null?0.5:s.portalX,0,1), ay=clamp(s.portalY==null?0.5:s.portalY,0,1);
    if(s.portalRoam){ const th=behClock*(s._roamW!=null?s._roamW:PORTAL_ROAM_W); ax=0.5+0.5*Math.sin(th); ay=0.5+0.5*Math.sin(2*th+0.9); }   // every image shares the one wandering anchor, so the nest still lines up exactly while the whole stack drifts with it
    s._portalA=[ax,ay];   // the host reads this to show the point on its pad
    const Ax=(2*ax-1)*HW, Ay=(1-2*ay)*HH;
    let perm=null; if(s.scatter){ if(!_portalPerm||_portalPerm.length!==N){ _portalPerm=[...Array(N).keys()]; let sd=(N*2654435761)>>>0; for(let q=N-1;q>0;q--){ sd=(sd*1664525+1013904223)>>>0; const r=sd%(q+1), t=_portalPerm[q]; _portalPerm[q]=_portalPerm[r]; _portalPerm[r]=t; } } perm=_portalPerm; }   // Scatter: the bank in a stable seeded shuffle (the ring's), so the sequence holds between renders and the loop joins
    let changed=false; for(let j=0;j<3;j++){ const i=iNew-j, k=((i%3)+3)%3, ci0=((i%N)+N)%N, ci=perm?perm[ci0]:ci0; if(meta[k].ci!==ci){ meta[k].ci=ci; changed=true; } }   // the three live images: the newest and the two before it (negative i before the clock starts, so the loop joins)
    if(changed)retexture();
    const an=animState(0,now), dsp=dispFor(0,now);   // displacement moves the whole nest as one (every card the same offset), so the pictures never part
    for(let j=0;j<3;j++){ const i=iNew-j, k=((i%3)+3)%3, m=cards[k];   // anchor: the same fraction of the frame and of every image, so the nest lines up at every scale
      let u=(tB-i*P)/T; if(rev)u=us-u;
      const sc=portalScale(u), op=clamp(u/fi,0,1)*(1-clamp((u-uc)/fo,0,1));
      const W=cover[0]*sc, H=cover[1]*sc, cx=Ax-(ax-0.5)*W, cy=Ay+(ay-0.5)*H;
      const r=applyAnim(an.type,an.variant,an.e,{px:cx,py:cy+(dsp?dsp.dy:0),pz:(dsp?dsp.dz:0),sc:1,op,rz:0});
      const depth=1-sc;   // smaller sits in front: near 1 at the thumbnail, 0 at the frame, negative beyond it, whichever way the images run
      m.visible=op>0.001; m.position.set(r.px,r.py,r.pz+depth*0.01); m.scale.set(W*r.sc,H*r.sc,1); setCardRot(m,0,0,r.rz,cardTiltFor(k));
      m.material.opacity=clamp(r.op,0,1); m.renderOrder=Math.round(depth*100); } }
  // spool: one frame hard-cutting through the bank. The run-up's cut rate falls from Intro to Main along the ramp curve, then holds at Main for one pass.
  // Cut times are pure functions of the clock, so preview and export match. The run-up's cut count is rounded to a whole number and it starts
  // wherever in the bank it must for its last cut to land on image 1.
  const SPOOL_RAMP=[0.85,1,0.95,0], SPOOL_REST=1;   // default curve: Drop, holds fast then falls late; Once rests this many seconds on the last image in an export
  let _spoolTab=null;
  function spoolY(c,u){ const x1=c[0],y1=c[1],x2=c[2],y2=c[3]; let lo=0,hi=1,t=u;
    for(let k=0;k<26;k++){ t=(lo+hi)/2; const m=1-t, x=3*m*m*t*x1+3*m*t*t*x2+t*t*t; if(x<u)lo=t; else hi=t; }
    const m=1-t; return clamp(m*m*m+3*m*m*t*y1+3*m*t*t*y2,0,1); }   // the curve runs from (0,1) to (1,0): 1 holds each image for 1/Intro, 0 for 1/Main
  function spoolSpec(){ const intro=clamp(s.spoolIntro||10,0.25,60), main=clamp(s.spoolMain||1.75,0.25,60), R=Math.max(0,s.spoolRun==null?2.4:+s.spoolRun),
      c=(Array.isArray(s.spoolRamp)&&s.spoolRamp.length===4)?s.spoolRamp.map(Number):SPOOL_RAMP, N=Math.max(1,Math.round(s.frames||1)), hold=!!s.spoolEnd, H=hold?(s.spoolOnce?0:clamp(+s.spoolHoldS||2,0.1,30)):0, key=[intro,main,R,c.join(","),N,hold,H].join("|");
    if(_spoolTab&&_spoolTab.key===key)return _spoolTab;
    const ST=480, cum=new Float64Array(ST+1), rate=u=>1/(1/main+(1/intro-1/main)*spoolY(c,u)); let acc=0;   // the curve sets the hold between cuts, not the rate, so a straight line slows evenly and each shape reads as drawn
    for(let k=1;k<=ST;k++){ const u0=(k-1)/ST, u1=k/ST; acc+=(rate(u0)+4*rate((u0+u1)/2)+rate(u1))/6*(R/ST); cum[k]=acc; }   // images passed since the start of the run-up
    const K=R>0?Math.max(1,Math.round(acc)):0;
    return (_spoolTab={key,intro,main,R,N,cum,ST,K,k:acc>0?K/acc:0,start:((-K)%N+N)%N,hold,L:hold?Math.max(0.1,R+H):R+N/main}); }   // the run-up always ends on the last image: Hold rests there, Play through cuts to image 1 and plays the bank
  function spoolIndex(tB){ const sp=spoolSpec(); let t, once=!!s.spoolOnce;
    if(once&&tB>=sp.L){ s._spoolT={t:sp.L,R:sp.R,L:sp.L,done:true}; return sp.N-1; }   // Once: rest on the last image
    t=once?Math.max(0,tB):((tB%sp.L)+sp.L)%sp.L; s._spoolT={t,R:sp.R,L:sp.L,done:false};
    if(t<sp.R){ const f=t/sp.R*sp.ST, k=Math.min(sp.ST-1,Math.floor(f)), c=sp.cum[k]+(sp.cum[k+1]-sp.cum[k])*(f-k), n=Math.min(sp.K-1,Math.floor(c*sp.k)); return (sp.start+n)%sp.N; }
    if(sp.hold)return sp.N-1;   // Hold: rest on the last image
    return Math.min(sp.N-1,Math.floor((t-sp.R)*sp.main)); }   // play-through: image 1 lands as the run-up ends, then the bank at Main
  function placeSpool(now){ const m=cards[0]; if(!m)return;
    const idx=spoolIndex(behClock*(s.pace||1)); if(meta[0]&&meta[0].ci!==idx){ meta[0].ci=idx; retexture(); }
    const S=(s.fitScale||1), A=s.aspect||1; let HH=CAM_HALF_H/S, HW=HH*(camera.aspect||1);
    const fa=opts.frameAspect; if(fa>0){ if(HW/HH>fa)HW=HH*fa; else HH=HW/fa; }   // a bento cell keeps the authored box, as on Portal
    const W0=(A>=HW/HH)?2*HW:2*HH*A, zm=s.spoolZoom|0, sT=s._spoolT, zp=sT?(sT.done?1:clamp(sT.t/Math.max(1e-6,sT.L),0,1)):0, za=clamp(+s.spoolZoomAmt||0.15,0,1),
      zf=zm?Math.max(2*HW/W0,2*HH/(W0/A))*(1+za*(zm===2?1-zp:zp)):1;   /* Scale drift (Peter, 10 Nov 2026): Up grows, Down shrinks across one loop; the card first covers the frame and the drift only adds to that, so no gap ever shows. The wrap lands on a cut, so the reset never reads */
    const sz=Math.max(0.05,s.cardSize||1), W=W0*zf*sz, H=W/A;   // the card fits inside the frame; at its default it matches the frame's shape, so it fills it
    const an=animState(0,now), dsp=dispFor(0,now), r=applyAnim(an.type,an.variant,an.e,{px:0,py:dsp?dsp.dy:0,pz:dsp?dsp.dz:0,sc:1,op:1,rz:0});   // Displace Y and Z move the one card; Pan X and Z move the component, as everywhere
    m.visible=true; m.position.set(r.px,r.py,r.pz); m.scale.set(W*r.sc,H*r.sc,1); setCardRot(m,0,0,r.rz,cardTiltFor(0));
    m.material.opacity=clamp(r.op,0,1); m.renderOrder=0; }
  // ── Globe (Peter, 15 Nov 2026; GLOBE_BRIEF): bank cards on a shape that turns or holds still — Globe, Cube, Ring, Triangle,
  // Hexagon or Letter, nested in Rows, laid Scatter or Uniform. Ported from the previs. Shapes are built in previs units and
  // scaled by GU. Every card of one image is one instanced batch, so 300 cards cost one draw call per bank image; a small
  // shader crops each card to its shape and rounds its corners, so Random ↔ a Cards aspect blends without re-baking.
  // The turn angle is a closed-form function of behClock (Moments included) and Morph steps on floor(t / every), so a
  // deterministic render matches the preview. Live-only blends (direction, lens, crop, sway, edits) snap in a render.
  const GU=2.83, G_MAX=420, G_MORPH=1.5, G_STAG=0.45, G_APPEAR=0.9, G_RUN=3.2, G_DIRB=1.2, G_RING=0.92, G_TUBE=0.1;
  let gMD=G_MORPH, gSD=G_STAG, gPD=G_APPEAR;   // live morph timing: the constants, or on Step the move time so letters re-form with the turn
  const G_ORDER=["globe","cube","triangle","ring","hexagon","letter"], G_NAT=[0.72,0.8,1,1,1.25,1.5,0.66,1.78,0.75,1.33];
  let G=null;
  function gRng(seed){ let a=seed>>>0; return ()=>{ a=(a+0x6D2B79F5)>>>0; let t=a; t=Math.imul(t^t>>>15,t|1); t^=t+Math.imul(t^t>>>7,t|61); return ((t^t>>>14)>>>0)/4294967296; }; }
  const gQuint=x=>{ x=clamp(x,0,1); return x*x*x*(x*(x*6-15)+10); };   // house curve: zero velocity and acceleration at both ends
  const gQuintI=x=>{ x=clamp(x,0,1); const x4=x*x*x*x; return x4*x*x-3*x4*x+2.5*x4; };   // its integral, 0.5 at 1
  function gEase(){ const c=s.curve, key=JSON.stringify(c||null);
    if(G&&G.easeKey===key)return G.ez;
    let ez; if(!c||key===JSON.stringify(MASTER.primary))ez={f:gQuint,I:gQuintI,I1:0.5};   // the default brand curve → the component's own quintic
    else { const f=bez(c), T=256, tab=new Float32Array(T+1); let acc=0; tab[0]=0; for(let i=1;i<=T;i++){ acc+=(f((i-0.5)/T))/T; tab[i]=acc; }   // a picked brand curve drives it instead; its integral tabulated once
      ez={f:x=>f(clamp(x,0,1)),I:x=>{ x=clamp(x,0,1)*T; const i=Math.floor(x), k=x-i; return i>=T?tab[T]:tab[i]+(tab[i+1]-tab[i])*k; },I1:tab[T]}; }
    if(G){ G.easeKey=key; G.ez=ez; } return ez; }
  function gGlyphs(w){ w=String(w||"").replace(/\s+/g,""); let a; try{ a=(typeof Intl!=="undefined"&&Intl.Segmenter)?[...new Intl.Segmenter(undefined,{granularity:"grapheme"}).segment(w)].map(x=>x.segment):Array.from(w); }catch(_){ a=Array.from(w); } return a.slice(0,8); }   // may be empty: no characters means no Letter step
  // ── shapes, in previs units (the outer shape about 1.1 across); each returns {pts:[{p:[x,y,z],n:[x,y,z]}], cell} ──
  function gSplit(n,w){ const tot=w.reduce((a,b)=>a+b,0); let left=n; return w.map((x,i)=>{ const k=i===w.length-1?left:Math.max(1,Math.round(n*x/tot)); left-=k; return k; }); }
  function gStep(P,outer,maxSpan){ return P.rows<2?0:Math.min(outer*(0.05+P.depth*0.3),maxSpan/(P.rows-1)); }
  const gNorm=v=>{ const l=Math.hypot(v[0],v[1],v[2])||1; return [v[0]/l,v[1]/l,v[2]/l]; };
  function gGlobeR(P){ const R0=1.12, sp=gStep(P,R0,0.85); return Array.from({length:P.rows},(_,k)=>R0-k*sp); }
  function gGlobe(P,n){ const radii=gGlobeR(P), out=[], ga=Math.PI*(3-Math.sqrt(5));
    gSplit(n,radii.map(r=>r*r)).forEach((k,ri)=>{ const R=radii[ri], seed=11+ri*7, r=gRng(seed);
      for(let i=0;i<k;i++){ const y=1-(i+0.5)/k*2, rad=Math.sqrt(Math.max(0,1-y*y)), th=ga*i+seed, p=[Math.cos(th)*rad,y,Math.sin(th)*rad], q=R*(0.94+r()*0.12); out.push({p:[p[0]*q,p[1]*q,p[2]*q],n:p}); } });
    return {pts:out,cell:0.2}; }
  function gUGlobe(P,n){ const radii=gGlobeR(P), out=[], cell=Math.sqrt(4*Math.PI*radii.reduce((t,r)=>t+r*r,0)/n);
    radii.forEach(R=>{ const rows=Math.max(2,Math.round(Math.PI*R/cell)); for(let i=0;i<rows;i++){ const phi=(i+0.5)/rows*Math.PI, y=Math.cos(phi)*R, rr=Math.sin(phi)*R, k=Math.max(1,Math.round(2*Math.PI*rr/cell));
      for(let j=0;j<k;j++){ const th=j/k*Math.PI*2+(i%2)*Math.PI/k, p=[Math.cos(th)*rr,y,Math.sin(th)*rr]; out.push({p,n:gNorm(p)}); } } });
    return {pts:out,cell}; }
  const G_FACES=[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]];
  function gFace(f){ const N=G_FACES[f], U=Math.abs(N[1])>0.5?[1,0,0]:[0,1,0], V=[N[1]*U[2]-N[2]*U[1],N[2]*U[0]-N[0]*U[2],N[0]*U[1]-N[1]*U[0]]; return {N,U,V}; }
  const gAt=(N,s0,U,u,V,v)=>[N[0]*s0+U[0]*u+V[0]*v,N[1]*s0+U[1]*u+V[1]*v,N[2]*s0+U[2]*u+V[2]*v];
  function gCubeS(P){ const s0=0.82, sp=gStep(P,s0,0.7); return Array.from({length:P.rows},(_,k)=>s0-k*sp); }
  function gCube(P,n){ const sizes=gCubeS(P), out=[];
    gSplit(n,sizes.map(x=>x*x)).forEach((cnt,si)=>{ const sz=sizes[si], r=gRng(23+si), per=Math.ceil(cnt/6), k=Math.ceil(Math.sqrt(per)); let made=0;
      for(let f=0;f<6&&made<cnt;f++){ const {N,U,V}=gFace(f), cells=[]; for(let a=0;a<k;a++)for(let b=0;b<k;b++)cells.push([a,b,r()]); cells.sort((x,y)=>x[2]-y[2]);
        for(let q=0;q<per&&made<cnt;q++,made++){ const [a,b]=cells[q], u=((a+0.5)/k*2-1)*sz*0.86+(r()-0.5)*sz*0.12, v=((b+0.5)/k*2-1)*sz*0.86+(r()-0.5)*sz*0.12; out.push({p:gAt(N,sz,U,u,V,v),n:N.slice()}); } } });
    return {pts:out,cell:0.2}; }
  function gUCube(P,n){ const sizes=gCubeS(P), out=[], cell=Math.sqrt(sizes.reduce((t,x)=>t+24*x*x,0)/n);   // one cell size for every cube, so rows line up into stripes as it turns
    sizes.forEach(sz=>{ const g=Math.max(1,Math.round(2*sz/cell)), c=2*sz/g; for(let f=0;f<6;f++){ const {N,U,V}=gFace(f); for(let a=0;a<g;a++)for(let b=0;b<g;b++)out.push({p:gAt(N,sz,U,-sz+(a+0.5)*c,V,-sz+(b+0.5)*c),n:N.slice()}); } });
    return {pts:out,cell}; }
  function gTorus(R,u,v){ const d=[Math.cos(v)*Math.cos(u),Math.cos(v)*Math.sin(u),Math.sin(v)]; return {p:[R*Math.cos(u)+d[0]*G_TUBE,R*Math.sin(u)+d[1]*G_TUBE,d[2]*G_TUBE],n:d}; }
  function gRingR(P){ const sp=gStep(P,G_RING,0.62); return Array.from({length:P.rows},(_,k)=>G_RING-k*sp); }
  function gRingS(P,n){ const radii=gRingR(P), out=[], phi=(Math.sqrt(5)-1)/2;
    gSplit(n,radii).forEach((k,ri)=>{ const r=gRng(41+ri); for(let i=0;i<k;i++)out.push(gTorus(radii[ri]*(0.97+r()*0.06),(i+r()*0.6)/k*Math.PI*2,((i*phi)%1)*Math.PI*2)); });
    return {pts:out,cell:0.2}; }
  function gURing(P,n){ const radii=gRingR(P), out=[]; let cell=Math.sqrt(4*Math.PI*Math.PI*G_TUBE*radii.reduce((a,b)=>a+b,0)/n); const around=Math.max(3,Math.round(2*Math.PI*G_TUBE/cell));
    radii.forEach(R=>{ const rows=Math.max(8,Math.round(2*Math.PI*R/cell)); for(let i=0;i<rows;i++)for(let j=0;j<around;j++)out.push(gTorus(R,i/rows*Math.PI*2,(j+(i%2)*0.5)/around*Math.PI*2)); });
    return {pts:out,cell:Math.min(cell,2*Math.PI*G_TUBE/around*1.1)}; }
  function gPrism(P,n,sides,uni){ const R0=sides===3?1.12:1.0, sp=gStep(P,1,0.62), out=[];   // a hollow outline, built like the Ring: a tube of cards round the edges, the centre open
    const outlines=Array.from({length:P.rows},(_,k)=>{ const R=R0*(1-k*sp), V=[]; for(let i=0;i<sides;i++){ const t=(sides===6?0:Math.PI/2)+i*2*Math.PI/sides; V.push([Math.cos(t)*R,Math.sin(t)*R]); } return {V,per:sides*2*R*Math.sin(Math.PI/sides)}; });
    const totalLen=outlines.reduce((t,o)=>t+o.per,0), base=Math.sqrt(2*Math.PI*G_TUBE*totalLen/n); let cell=base;
    const around=Math.max(3,Math.round(2*Math.PI*G_TUBE/base));
    outlines.forEach((o,oi)=>{ const r=gRng(71+oi*11+sides), share=Math.max(sides*3,Math.round(n*o.per/totalLen));
      for(let e=0;e<sides;e++){ const a=o.V[e], b=o.V[(e+1)%sides], L=Math.hypot(b[0]-a[0],b[1]-a[1]), nx=(b[1]-a[1])/L, ny=-(b[0]-a[0])/L, m=uni?Math.max(1,Math.round(L/cell)):Math.max(1,Math.round(share/sides/around));
        for(let j=0;j<m;j++)for(let q=0;q<around;q++){ const t=(j+0.5+(uni?0:(r()-0.5)*0.7))/m, v=(q+(j%2)*0.5+(uni?0:(r()-0.5)*0.7))/around*Math.PI*2, d=[Math.cos(v)*nx,Math.cos(v)*ny,Math.sin(v)];
          out.push({p:[a[0]+(b[0]-a[0])*t+d[0]*G_TUBE,a[1]+(b[1]-a[1])*t+d[1]*G_TUBE,d[2]*G_TUBE],n:d}); } } });
    if(uni)cell=Math.min(cell,2*Math.PI*G_TUBE/around*1.1); return {pts:out,cell:uni?cell:0.2}; }
  const _gMasks=new Map();
  function gMask(ch,font){ const key=ch+"|"+font; let M=_gMasks.get(key); if(M)return M;
    const S=220, cv=makeCanvas(); cv.width=cv.height=S; const g=cv.getContext("2d"); g.fillStyle="#000"; g.textAlign="center"; g.textBaseline="middle";
    g.font="800 "+(S*0.78)+"px "+(font?("\""+font+"\", "):"")+"\"Arial Black\", Arial, \"Noto Sans\", \"Noto Sans CJK SC\", \"PingFang SC\", \"Hiragino Sans\", \"Segoe UI Symbol\", \"Apple Color Emoji\", \"Segoe UI Emoji\", \"Noto Color Emoji\", sans-serif";   // the brand font first, then system fonts that cover symbols, CJK and emoji
    g.fillText(ch||"S",S/2,S*0.54); const d=g.getImageData(0,0,S,S).data, on=(x,y)=>x>=0&&y>=0&&x<S&&y<S&&d[(Math.round(y)*S+Math.round(x))*4+3]>128;
    let area=0,minX=S,maxX=0,minY=S,maxY=0; for(let y=0;y<S;y++)for(let x=0;x<S;x++)if(on(x,y)){ area++; if(x<minX)minX=x; if(x>maxX)maxX=x; if(y<minY)minY=y; if(y>maxY)maxY=y; }
    M={on,area,minX,maxX,minY,maxY,cx:(minX+maxX)/2,cy:(minY+maxY)/2,sc:2.0/Math.max(1,Math.max(maxY-minY,(maxX-minX)*0.9))}; if(_gMasks.size>40)_gMasks.clear(); _gMasks.set(key,M); return M; }
  const gLZ=(l,L,gap)=>(l-(L-1)/2)*gap;
  function gLGap(P,c){ return P.rows<2?0:Math.min(c*(0.6+P.depth*4),2.0/(P.rows-1)); }
  function gLetter(P,n,ch){ const M=gMask(ch,P.font); if(!M.area)return gGlobe(P,n);
    const L=P.rows, per=Math.ceil(n/L), r=gRng(31+String(ch||"S").codePointAt(0)), cand=[];
    for(let y=M.minY;y<=M.maxY;y+=2)for(let x=M.minX;x<=M.maxX;x+=2)if(M.on(x,y))cand.push([x,y]);
    for(let i=cand.length-1;i>0;i--){ const j=Math.floor(r()*(i+1)); const t=cand[i]; cand[i]=cand[j]; cand[j]=t; }
    let minD=Math.sqrt(cand.length*4/per)*1.1, picked=[];
    while(picked.length<per&&minD>1){ picked=[]; const m2=minD*minD; for(const c of cand){ let ok=true; for(let q=0;q<picked.length;q++){ const p=picked[q]; if((p[0]-c[0])*(p[0]-c[0])+(p[1]-c[1])*(p[1]-c[1])<=m2){ ok=false; break; } } if(ok){ picked.push(c); if(picked.length>=per)break; } } minD*=0.88; }
    if(!picked.length)return gGlobe(P,n);
    const gap=gLGap(P,0.16), out=[]; for(let i=0;out.length<n;i++){ const c=picked[i%picked.length], l=Math.floor(i/picked.length)%L; out.push({p:[(c[0]-M.cx)*M.sc,-(c[1]-M.cy)*M.sc,gLZ(l,L,gap)+(r()-0.5)*0.04],n:[0,0,1]}); }
    return {pts:out,cell:0.2}; }
  function gULetter(P,n,ch){ const M=gMask(ch,P.font); if(!M.area)return gUGlobe(P,n);
    const L=P.rows, step=Math.max(3,Math.sqrt(M.area/(n/L))), cell=step*M.sc, gap=gLGap(P,cell), out=[];
    for(let y=M.minY+step/2;y<=M.maxY;y+=step)for(let x=M.minX+step/2;x<=M.maxX;x+=step)if(M.on(x,y))for(let l=0;l<L;l++)out.push({p:[(x-M.cx)*M.sc,-(y-M.cy)*M.sc,gLZ(l,L,gap)],n:[0,0,1]});
    return {pts:out,cell}; }
  function gNear(pts){ const m=pts.length;   // each card's gap to its nearest neighbour on its own surface: a card is never drawn wider than it, so neighbours never overlap (Peter, 15 Nov 2026)
    for(let i=0;i<m;i++){ const a=pts[i].p, nv=pts[i].n, nl=Math.hypot(nv[0],nv[1],nv[2])||1; let best=Infinity;
      for(let j=0;j<m;j++){ if(j===i)continue; const b=pts[j].p, dx=b[0]-a[0], dy=b[1]-a[1], dz=b[2]-a[2], d2=dx*dx+dy*dy+dz*dz; if(d2>=best*best)continue;
        const dn=(dx*nv[0]+dy*nv[1]+dz*nv[2])/nl; if(dn*dn>d2-dn*dn)continue;   // mostly along the normal: a card on the layer behind, not a neighbour
        best=Math.sqrt(d2); }
      pts[i].nn=best; }
    const fin=pts.map(t=>t.nn).filter(isFinite).sort((x,y)=>x-y), med=fin.length?fin[fin.length>>1]:Infinity;   // one cap for the whole shape, its typical gap: per-card gaps gave scattered shapes random scales (Peter, 15 Nov 2026)
    pts.forEach(t=>{ t.nn=med; }); }
  function gTargets(st){ const P=st.P, n=P.count, uni=P.uni, sh=st.shape, key=sh+"|"+(sh==="letter"?st.ch:"")+"|"+P.key;
    let T=G.tcache.get(key); if(T)return T;
    if(sh==="triangle"||sh==="hexagon")T=gPrism(P,n,sh==="triangle"?3:6,uni);
    else if(uni)T=sh==="cube"?gUCube(P,n):sh==="ring"?gURing(P,n):sh==="letter"?gULetter(P,n,st.ch):gUGlobe(P,n);
    else T=sh==="cube"?gCube(P,n):sh==="ring"?gRingS(P,n):sh==="letter"?gLetter(P,n,st.ch):gGlobe(P,n);
    if(T.pts.length>G_MAX)T.pts.length=G_MAX;
    if(sh==="letter"){ let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity,z0=Infinity,z1=-Infinity; T.pts.forEach(({p})=>{ x0=Math.min(x0,p[0]); x1=Math.max(x1,p[0]); y0=Math.min(y0,p[1]); y1=Math.max(y1,p[1]); z0=Math.min(z0,p[2]); z1=Math.max(z1,p[2]); });
      const cx=(x0+x1)/2, cy=(y0+y1)/2, cz=(z0+z1)/2; T.pts.forEach(({p})=>{ p[0]-=cx; p[1]-=cy; p[2]-=cz; }); }   // a letter turns about its own middle: the layers behind no longer swing round the front one (Peter, 15 Nov 2026)
    gNear(T.pts);
    let lo=Infinity,hi=-Infinity; T.pts.forEach(t=>{ if(t.p[1]<lo)lo=t.p[1]; if(t.p[1]>hi)hi=t.p[1]; }); T.lo=lo; T.hi=hi; T.shape=sh;
    if(G.tcache.size>24)G.tcache.clear(); G.tcache.set(key,T); return T; }
  // ── timing ──
  function gVel(){ return clamp(s.globeSpeed==null?30:s.globeSpeed,0,100)/100*0.9*(s.pace||1); }   // rad/s
  function gProfile(m){ return m==="expand"?{f:0.4,E:2.0}:{f:0.2,E:1.6}; }   // f: the drift floor. Pause never stops dead (Peter, 15 Nov 2026)
  // the turn angle at time t: a pure function of the clock (and the Moment), so preview and export agree frame for frame
  // Step (Peter, 19 Nov 2026): the continuous angle, quantised — hold, then ease one step on the system curve. Steps land on whole multiples, so loops and Moments carry on as before
  function gStepA(a,P){ const S=P.stepA; if(!S)return a; const k=Math.floor(a/S), x=a/S-k, mf=P.stepMf, dr=P.stepDr||0; if(x<1-mf)return S*(k+dr*x/(1-mf)); const u=clamp((x-(1-mf))/mf,0,1), lin=Math.min(1-dr,dr*mf/(1-mf)); return S*(k+dr+lin*u+(1-dr-lin)*gEase().f(u)); }   // the move carries the drift speed in and out, so there is no stall at either end   // Drift: that share of the step creeps on through the hold
  function gPhase(t,P,F){ const r=gPhaseC(t,P); r.angle=F?gStepA(r.angle*F.q1,P)*F.q2:gStepA(r.angle,P); return r; }   // F: the seamless fit, renders only
  // The seamless loop: P is its length, q1 and q2 the nudges a render gives the turn so the shape is back where it began at the join.
  // A plain turn is its own loop. Under a Transition the cycle is the loop: it repeats whole (up to 8 times, inside the cap) until the turn
  // lands within reach of whole turns, then the turn is snapped onto them; a turn too slow to get round is held still (the Core's rule for every secondary motion).
  function gLoopFit(P){ const dr=String(s.globeDir||"right"), dm=Math.hypot(/right|left/.test(dr)?1:0,/up|down/.test(dr)?1:0), turn=dm>0&&P.v>1e-6, T=P.stepMove+P.stepHold, stepM=!!(P.stepA&&P.morph!=="off"&&P.v>1e-6), one={P:0,q1:1,q2:1};
    let C=0; if(P.morph!=="off"){ const n=gSeq(P).seq.length; if(n>1)C=n*(P.stepA?T:P.every); }
    if(!C&&P.moment!=="off")C=G_RUN+2*gProfile(P.moment).E+P.hold;
    if(!C){ if(!turn)return one; if(!P.stepA){ one.P=2*Math.PI/(P.v*dm); return one; }
      const deg=Math.max(1,Math.round(P.stepA*dm*180/Math.PI)); let a=360,b=deg; while(b){ const r=a%b; a=b; b=r; } one.P=(360/a)*T; return one; }   // steps: as many as bring the shape round to where it began
    one.P=C; if(!turn)return one;
    const aC=gPhaseC(C,P).angle, CAP=Math.max(C,loopCap||45); let best=null;
    for(let k=1;k<=8&&C*k<=CAP+1e-9;k++){ const raw=aC*k; let q1=1, tot=raw; if(P.stepA&&!stepM){ const M=Math.max(1,Math.round(raw/P.stepA)); q1=M*P.stepA/raw; tot=M*P.stepA; }   // a stepped turn under a Moment ends on a whole step
      const cyc=tot*dm/(2*Math.PI); if(cyc<0.75)continue; const W=Math.round(cyc), e=Math.abs(W-cyc)/cyc; if(!best||e<best.e-1e-9)best={k,q1,q2:W/cyc,e}; if(best.e<=0.12)break; }
    return best?{P:C*best.k,q1:best.q1,q2:best.q2}:{P:C,q1:1,q2:0}; }
  function gPhaseC(t,P){ const v=P.v, m=P.moment; if(m!=="pause"&&m!=="expand")return {angle:v*t,hold:false,env:0,stage:"run",cycle:-1};
    const ez=gEase(), {f,E}=gProfile(m), H=P.hold, C=G_RUN+E+H+E, ex=m==="expand", k=Math.floor(t/C); let u=t-k*C, a=k*v*(G_RUN+E*(1+f)+f*H);
    const base={cycle:k,holdT:k*C+G_RUN+E};
    if(u<G_RUN)return Object.assign(base,{angle:a+v*u,hold:false,env:0,stage:"run"});
    a+=v*G_RUN; u-=G_RUN;
    if(u<E){ const x=u/E; return Object.assign(base,{angle:a+v*(u-(1-f)*E*ez.I(x)),hold:false,env:ex?ez.f(x):0,stage:"slow"}); }
    a+=v*E*(1-(1-f)*ez.I1); u-=E;
    if(u<H)return Object.assign(base,{angle:a+v*f*u,hold:true,env:ex?1:0,stage:"hold"});
    a+=v*f*H; u-=H; const x=u/E;
    return Object.assign(base,{angle:a+v*(f*u+(1-f)*E*ez.I(x)),hold:false,env:ex?1-ez.f(x):0,stage:"resume"}); }
  function gDamp(cur,target,key,time,dt){ const w=2/time, x=w*dt, e=1/(1+x+0.48*x*x+0.235*x*x*x), ch=cur-target, tv=(G.sv[key]+w*ch)*dt; G.sv[key]=(G.sv[key]-w*tv)*e; return target+(ch+tv)*e; }   // critically damped follow: smooth both ends, no overshoot, frame-rate independent
  const _gQv=new THREE.Quaternion(), _gQs=new THREE.Quaternion(), _gQr=new THREE.Quaternion(), _gQa=new THREE.Quaternion(), _gQb=new THREE.Quaternion(), _gE=new THREE.Euler();
  const _gAY=new THREE.Vector3(0,1,0), _gAX=new THREE.Vector3(1,0,0), _gAZ=new THREE.Vector3(0,0,1);
  const _gAD=new THREE.Vector3();
  function gSpinQ(q,dir,a){ dir=String(dir||"right"); const h=/right/.test(dir)?1:/left/.test(dir)?-1:0, v=/down/.test(dir)?1:/up/.test(dir)?-1:0;   // a pure turn: left/right about the vertical, up/down about the horizontal, one of each turns on the diagonal (Peter, 15 Nov 2026: no tilt or sway, it read as an orbit)
    if(!h&&!v)return q.identity(); return q.setFromAxisAngle(_gAD.set(v,h,0).normalize(),a*Math.hypot(h,v)); }   // the two turns add: a diagonal runs each direction at full speed, √2 the single rate (Peter, 19 Nov 2026: combined read slower)
  function gTwist(q,O,dir){ dir=String(dir||"none"); const h=/right/.test(dir)?1:/left/.test(dir)?-1:0, v=/down/.test(dir)?1:/up/.test(dir)?-1:0; if(!h&&!v)return q.identity();   // keep only the turn about the new axis: dropping a direction stands the shape back up instead of carrying the old diagonal tilt (Peter, 19 Nov 2026)
    _gAD.set(v,h,0).normalize(); const d=O.x*_gAD.x+O.y*_gAD.y+O.z*_gAD.z; q.set(_gAD.x*d,_gAD.y*d,_gAD.z*d,O.w); return q.lengthSq()<1e-9?q.identity():q.normalize(); }
  function gSegQ(q,sg,angle,sway){ return gSpinQ(q,sg.dir,angle-sg.a0,sway).multiply(sg.K); }
  function gGroupQ(q,angle,sway,det){ if(det)return gSpinQ(q,s.globeDir||"right",angle,sway);
    gSegQ(q,G.spin,angle,sway); const w=G.spinPrev?clamp((behClock-G.spin.t0)/G_DIRB,0,1):1;
    if(G.spinPrev&&w<1){ gSegQ(_gQa,G.spinPrev,angle,sway); q.copy(_gQa.slerp(_gQb.copy(q),gEase().f(w))); } return q; }   // a direction change carries on from the current orientation and blends over 1.2 s
  // ── the state sequence Morph steps through ──
  function gSeq(P){ const word=gGlyphs(P.word), sh=(P.shape==="letter"&&!word.length)?"globe":P.shape, out=[];   // no characters: Letter has nothing to draw, so it stands as a Globe and Reshape skips it (Peter, 15 Nov 2026)
    if(P.morph==="letters"&&!word.length)return {seq:[{shape:sh,ch:""}],start:0};
    if(P.morph==="letters"){ word.forEach(c=>out.push({shape:"letter",ch:c})); return {seq:out,start:0}; }
    if(P.morph==="shapes"){ G_ORDER.forEach(x=>{ if(x==="letter")word.forEach(c=>out.push({shape:"letter",ch:c})); else out.push({shape:x,ch:""}); }); return {seq:out,start:Math.max(0,out.findIndex(q=>q.shape===sh))}; }
    return {seq:[{shape:sh,ch:word[0]}],start:0}; }
  function gTexFor(ci,cb){ const nat=gNatAr(ci), src=frontSrc(ci,nat,0); if(!src)return null; const live=isLiveCard(ci); return {tex:live?liveTex(src):sharedTex(src,nat,0,"front"),live,nat}; }
  function gPosOf(ci){ const f=contentFn&&contentFn.posOf; let q=null; try{ q=f?f(ci):null; }catch(_){} return (q&&isFinite(q.x)&&isFinite(q.y))?{x:clamp(q.x/100,0,1),y:clamp(q.y/100,0,1)}:{x:0.5,y:0.5}; }   // the host's Frame in card focal point, as background-position %
  function gNatAr(ci){ const f=contentFn&&contentFn.aspectOf; let a=null; try{ a=f?f(ci):null; }catch(_){} return (a>0.05&&a<20)?a:G_NAT[ci%G_NAT.length]; }   // the host's own picture shape; placeholders take a varied shape
  const G_FADE={col:{value:new THREE.Color("#0c0c0e")},nf:{value:new THREE.Vector3(0,1,0)}}, _gFc=new THREE.Vector3(), _gFs=new THREE.Vector3();   // Fade back: cards behind the centre mix into the background colour, opaque all the way (Peter, 15 Nov 2026)
  function gMat(tex){ const mat=new THREE.MeshBasicMaterial({map:tex,side:THREE.DoubleSide,alphaTest:0.5,alphaToCoverage:true});
    mat.onBeforeCompile=sh=>{ sh.uniforms.uFadeCol=G_FADE.col; sh.uniforms.uFadeNF=G_FADE.nf; sh.vertexShader=sh.vertexShader.replace("#include <common>","#include <common>\nattribute vec4 aCrop;\nattribute vec4 aShape;\nuniform vec3 uFadeNF;\nvarying vec2 vCardUv;\nvarying vec4 vShape;\nvarying float vFade;")
        .replace("#include <uv_vertex>","#include <uv_vertex>\nvCardUv = uv;\nvShape = aShape;\n{ vec4 gc = modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0); vFade = smoothstep(-1.5, 1.0, (-gc.z - uFadeNF.x) / uFadeNF.y) * uFadeNF.z; }\n#ifdef USE_UV\nvUv = uv * aCrop.xy + aCrop.zw;\n#endif");
      sh.fragmentShader=sh.fragmentShader.replace("#include <common>","#include <common>\nuniform vec3 uFadeCol;\nvarying vec2 vCardUv;\nvarying vec4 vShape;\nvarying float vFade;")
        .replace("#include <alphatest_fragment>","{ vec2 hs = vShape.x >= 1.0 ? vec2(0.5*vShape.x, 0.5) : vec2(0.5, 0.5/vShape.x);\n  vec2 q = (vCardUv - 0.5) * 2.0 * hs; float r = vShape.y * min(hs.x, hs.y);\n  vec2 dd = abs(q) - (hs - r); float sd = length(max(dd, 0.0)) + min(max(dd.x, dd.y), 0.0) - r;\n  diffuseColor.a *= clamp(0.5 - sd / max(fwidth(sd), 1e-5), 0.0, 1.0); diffuseColor.rgb *= vShape.z; diffuseColor.rgb = mix(diffuseColor.rgb, uFadeCol, vFade); }\n#include <alphatest_fragment>"); };   // corners drawn here, at the card's live shape
    mat.customProgramCacheKey=()=>"globe-card"; return mat; }
  function gGroups(N){ const cap=Math.ceil(G_MAX/N)+1;
    for(let ci=0;ci<N;ci++){ const t=gTexFor(ci); if(!t)continue; const geo2=new THREE.PlaneGeometry(1,1);
      geo2.setAttribute("aCrop",new THREE.InstancedBufferAttribute(new Float32Array(cap*4),4)); geo2.setAttribute("aShape",new THREE.InstancedBufferAttribute(new Float32Array(cap*4),4));
      const mesh=new THREE.InstancedMesh(geo2,gMat(t.tex),cap); mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.frustumCulled=false; mesh.count=0; inner.add(mesh);
      G.groups[ci]={mesh,geo:geo2,live:t.live,nat:t.nat,cap}; } }
  function gClearGroups(){ (G.groups||[]).forEach(g=>{ if(!g)return; inner.remove(g.mesh); g.geo.dispose(); g.mesh.material.dispose(); }); G.groups=[]; }
  const _gRM=new THREE.Matrix4(), _gRV=new THREE.Vector3();
  const _gRI=new THREE.Matrix4(), _gRo=new THREE.Vector3(), _gRd=new THREE.Vector3(), _gRw=new THREE.Vector3();
  function gPick(ray){ if(!G||!G.N)return null; let best=null, bd=Infinity;   // Globe: ray against each batched card's own square, nearest wins
    G.groups.forEach((g,ci)=>{ if(!g)return; for(let slot=0;slot<g.mesh.count;slot++){ g.mesh.getMatrixAt(slot,_gRM); _gRM.premultiply(g.mesh.matrixWorld); _gRI.copy(_gRM).invert();
      _gRo.copy(ray.origin).applyMatrix4(_gRI); _gRd.copy(ray.origin).add(ray.direction).applyMatrix4(_gRI).sub(_gRo); if(Math.abs(_gRd.z)<1e-9)continue;
      const t=-_gRo.z/_gRd.z; if(t<=0)continue; const x=_gRo.x+_gRd.x*t, y=_gRo.y+_gRd.y*t; if(Math.abs(x)>0.5||Math.abs(y)>0.5)continue;
      _gRw.set(x,y,0).applyMatrix4(_gRM); const d=_gRw.distanceTo(ray.origin); const i=(G.idx[ci]||[])[slot]; if(d<bd&&i!=null){ bd=d; best={i,ci}; } } });
    return best; }
  function gCardRect(i){ if(!G||!G.N)return null; const g=G.groups[i%G.N], slot=G.at[i]; if(!g||slot==null||slot>=g.mesh.count)return null;   // screen box of one batched card, for the selection overlay
    const r=renderer.domElement.getBoundingClientRect(); if(!r.width||!r.height)return null; g.mesh.getMatrixAt(slot,_gRM); _gRM.premultiply(g.mesh.matrixWorld);
    let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9; for(const c of [[-0.5,-0.5],[0.5,-0.5],[0.5,0.5],[-0.5,0.5]]){ _gRV.set(c[0],c[1],0).applyMatrix4(_gRM).project(camera); if(_gRV.z>1)return null;
      const sx=r.left+(_gRV.x*0.5+0.5)*r.width, sy=r.top+(-_gRV.y*0.5+0.5)*r.height; if(sx<x0)x0=sx; if(sx>x1)x1=sx; if(sy<y0)y0=sy; if(sy>y1)y1=sy; }
    return { x:x0, y:y0, w:x1-x0, h:y1-y0 }; }
  function globeDispose(){ if(!G)return; gClearGroups(); G=null; if(camera.fov!==CAM_FOV||camera.position.z!==CAM_DIST){ camera.fov=CAM_FOV; camera.position.z=CAM_DIST; camera.far=100; camera.updateProjectionMatrix(); } }
  function gParams(){ const shape=G_ORDER.indexOf(s.globeShape)>=0?s.globeShape:"globe", uni=s.globeArr==="uniform", count=Math.round(clamp(s.globeCount||48,16,300)), rows=Math.round(clamp(s.globeRows||1,1,6)), depth=clamp(s.globeDepth==null?50:s.globeDepth,0,100)/100;
    const word=gGlyphs(s.globeWord==null?"S":s.globeWord).join(""), font=s.globeFont||"", morph=(s.globeMorph==="shapes"||s.globeMorph==="letters")?s.globeMorph:"off", moment=(s.globeMoment==="pause"||s.globeMoment==="expand")?s.globeMoment:"off";
    const dr=String(s.globeDir||"right"), dm=Math.hypot(/right|left/.test(dr)?1:0,/up|down/.test(dr)?1:0)||1, stepA=s.globeStep?((s.globeStepSize>0?clamp(s.globeStepSize,15,360)*Math.PI/180:2*Math.PI/(shape==="cube"?4:shape==="triangle"?3:6)))/dm:0, mv=clamp(s.globeStepTime||1.1,0.4,2.5), T=mv+clamp(s.globeStepHold==null?1.5:s.globeStepHold,0.1,5), v0=stepA?stepA/T:gVel(), stepMf=stepA?mv/T:0.5;   // Step: Step time + Hold set the pace (Speed hides); the turn rate is one step per cycle   // a step a quarter turn on Cube, a third on Triangle, a sixth otherwise; the move takes about 1.1 s of each step, the rest holds
    const stepDr=clamp((s.globeStepDrift||0)/100,0,0.6);
    return {stepA,stepMf,stepDr,stepMove:mv,stepHold:T-mv,shape,uni,count,rows,depth,word,font,morph,moment,every:clamp(s.globeEvery||3.6,2,8),hold:clamp(s.globeHold||2.4,1.6,5),v:v0,key:[uni?"u":"s",count,rows,depth.toFixed(2),font].join("|")}; }
  // where card i stands in a transition from target set A to B at local time lt (seconds since it began)
  function gTween(A,B,i,lt,out){ const a=A&&A.pts[i], b=B.pts[i], ez=gEase().f;
    const ref=b||a, hi=(b?B:A).hi, lo=(b?B:A).lo, dl=gSD*((hi-ref.p[1])/Math.max(1e-6,hi-lo)*0.8+gRng(i*17+3)()*0.2);
    const m=ez((lt-dl)/gMD), app=lt>=dl?ez((lt-dl)/gPD):0;
    if(a&&b){ for(let k=0;k<3;k++){ out.p[k]=a.p[k]+(b.p[k]-a.p[k])*m; out.n[k]=a.n[k]+(b.n[k]-a.n[k])*m; } out.vis=1; out.m=m;
      if(m>0&&m<1){ const sx=a.p[0]+b.p[0], sy=a.p[1]+b.p[1], sz=a.p[2]+b.p[2], L=Math.hypot(sx,sy,sz); if(L>1e-4){ const k2=Math.sin(Math.PI*m)*0.14/L; out.p[0]+=sx*k2; out.p[1]+=sy*k2; out.p[2]+=sz*k2; } } }   // a soft outward arc, so cards flow round each other
    else if(b){ for(let k=0;k<3;k++){ out.p[k]=b.p[k]*(0.2+0.8*m); out.n[k]=b.n[k]; } out.vis=app; out.m=1; }   // new cards grow in on their slot in the sweep
    else { for(let k=0;k<3;k++){ out.p[k]=a.p[k]; out.n[k]=a.n[k]; } out.vis=1-ez((lt-dl)/gPD); out.m=0; }   // removed cards shrink out
    return out; }
  const _gM=new THREE.Matrix4(), _gL=new THREE.Matrix4(), _gP=new THREE.Vector3(), _gN=new THREE.Vector3(), _gU=new THREE.Vector3(), _gS=new THREE.Vector3(), _gZ=new THREE.Vector3(), _gQc=new THREE.Quaternion(), _gQf=new THREE.Quaternion(), _gQg=new THREE.Quaternion(), _gQo=new THREE.Quaternion();
  const _gCtr=new THREE.Vector3(0,0,2.1*GU);   // where the Expand hero glides to
  function placeGlobe(now,dt,det){
    if(!G)G={groups:[],N:0,texKey:"",tcache:new Map(),sv:{face:0,fov:0,crop:0,sway:0,uni:0},face:1,fov:32,rnd:1,sway:0.25,uni:0,spin:{dir:s.globeDir||"right",a0:0,K:new THREE.Quaternion(),t0:-99},spinPrev:null,off:0,P:null,tr:null,shown:null,beat:-1,mOrigin:0,heroCycle:-1,hero:-1,nShown:0,cardV:[]};
    { inner.updateMatrixWorld(); _gFc.setFromMatrixPosition(inner.matrixWorld).applyMatrix4(camera.matrixWorldInverse); _gFs.setFromMatrixScale(inner.matrixWorld); G_FADE.nf.value.set(-_gFc.z, Math.max(1e-3,GU*_gFs.x), clamp((+s.globeFade||0)/100,0,1)); }   // depth measured from the shape centre, in outer radii
    const P=gParams(); if(!G.mInit){ G.mOrigin=-P.every+0.6; G.mInit=true; }
    const N=Math.max(1,Math.round(s.frames||1)), tk=N+"|"+(s.corner==null?0.1:s.corner)+"|"+_feedTexGen;
    if(G.texKey!==tk){ gClearGroups(); gGroups(N); G.N=N; G.texKey=tk; }
    // live: a speed, hold or Moment change keeps the angle where it is; a render runs from zero
    if(!det&&G.P&&(G.P.v!==P.v||G.P.moment!==P.moment||G.P.hold!==P.hold||G.P.stepA!==P.stepA||G.P.stepMf!==P.stepMf||G.P.stepDr!==P.stepDr))G.off+=gPhase(behClock,G.P).angle-gPhase(behClock,P).angle;
    if(det)G.off=0;
    const LF=det?gLoopFit(P):null, ph=gPhase(behClock,P,LF); ph.angle+=G.off;
    // direction: a new segment carries on from where the shape is now
    const dir=s.globeDir||"right"; if(!det&&dir!==G.spin.dir){ const O=gGroupQ(new THREE.Quaternion(),G.lastA==null?ph.angle:G.lastA,G.sway,false); G.spinPrev=G.spin; G.spin={dir,a0:ph.angle,K:gTwist(new THREE.Quaternion(),O,dir),t0:behClock}; }
    G.lastA=ph.angle;
    // the shape: Morph steps on floor(t / every); an edit morphs from wherever the cards are now
    const stepM=!!(P.stepA&&P.morph!=="off"&&P.v>1e-6), SQ=gSeq(P), every=stepM?P.stepMove+P.stepHold:P.every;   // Step + Reshape/Spell: one re-form per step, starting with the move (Peter, 19 Nov 2026)
    if(stepM){ gMD=P.stepMove*0.75; gSD=P.stepMove*0.25; gPD=P.stepMove*0.6; } else { gMD=G_MORPH; gSD=G_STAG; gPD=G_APPEAR; }
    if(!det&&G.P&&G.P.morph!==P.morph&&P.morph!=="off")G.mOrigin=behClock-every+0.6;   // the first step comes 0.6 s after Morph goes on
    const mo=stepM?(P.stepHold-every):det?(-every+0.6):G.mOrigin, beat=P.morph==="off"?0:Math.max(0,Math.floor((behClock-mo)/every)), L=SQ.seq.length;
    const stOf=k=>{ const q=SQ.seq[((SQ.start+k)%L+L)%L]; return {P,shape:q.shape,ch:q.ch||gGlyphs(P.word)[0]}; };
    const cur=stOf(beat), Tcur=gTargets(cur);
    let A=null, B=Tcur, lt=99;
    if(P.morph!=="off"&&(beat>0||det)){ lt=behClock-(mo+beat*every);   // a render opens on the tail of the re-form that closes the loop, so the join matches
    if(lt<gMD+gSD+gPD)A=gTargets(stOf(beat-1)); }
    const editKey=P.key+"|"+cur.shape+"|"+cur.ch;
    if(!det){ if(G.shownKey&&G.shownKey!==editKey&&G.beatSeen===beat&&G.shown){ G.tr={from:{pts:G.shown.map(x=>({p:x.p.slice(),n:x.n.slice()})),lo:B.lo,hi:B.hi},t0:behClock}; }   // an edit (not a Morph step) morphs from the live positions
      G.shownKey=editKey; G.beatSeen=beat;
      if(G.tr){ const lt2=behClock-G.tr.t0; if(lt2<gMD+gSD+gPD){ A=G.tr.from; lt=lt2; } else G.tr=null; } }
    else G.tr=null;
    // live blends: face camera, lens, crop, sway, arrangement — a render takes the end state
    const rndT=s.globeCards==="set"?0:1, uniT=P.uni?1:0, faceT=s.globeFace===false||s.globeFace===0?0:1, swayT=(P.uni?1:0.25)*(cur.shape==="letter"?0.45:cur.shape==="cube"?0.4:1), fovT=P.uni?13:32;
    if(det){ G.face=faceT; G.rnd=rndT; G.uni=uniT; G.sway=swayT; G.fov=fovT; }
    else { G.face=gDamp(G.face,faceT,"face",0.35,dt); G.rnd=gDamp(G.rnd,rndT,"crop",0.4,dt); G.uni=gDamp(G.uni,uniT,"uni",0.4,dt); G.sway=gDamp(G.sway,swayT,"sway",0.8,dt); G.fov=gDamp(G.fov,fovT,"fov",0.6,dt); }
    // the lens: Scatter a normal lens for depth, Uniform a long lens so rows line up; the framing at z=0 holds
    { const f=clamp(G.fov,5,60); if(Math.abs(camera.fov-f)>1e-3){ camera.fov=f; camera.position.z=CAM_HALF_H/Math.tan(f*Math.PI/360); camera.far=camera.position.z+60; camera.updateProjectionMatrix(); } }
    // Expand: the hero is the card nearest front-centre when the turn settles
    gGroupQ(_gQg,ph.angle,G.sway,det);
    if(P.moment==="expand"&&ph.stage!=="run"&&ph.cycle!==G.heroCycle){ G.heroCycle=ph.cycle; const qh=gGroupQ(new THREE.Quaternion(),gPhase(ph.holdT,P,LF).angle+G.off,G.sway,det); let best=-1,bs=-1e9;
      B.pts.forEach((t,i)=>{ _gP.set(t.p[0],t.p[1],t.p[2]).applyQuaternion(qh); const sc=_gP.z-0.8*Math.hypot(_gP.x,_gP.y); if(sc>bs){ bs=sc; best=i; } }); G.hero=best; }
    if(P.moment!=="expand"){ G.heroCycle=-1; G.hero=-1; }
    // camera-facing in the shape's own space: undo the Pose turn on outer
    outer.updateMatrixWorld(true); outer.getWorldQuaternion(_gQo); _gQf.copy(_gQo).invert().multiply(camera.quaternion);
    const n=Math.max(B.pts.length,A?A.pts.length:0), ez=gEase().f, cellB=B.cell||0.2, size=clamp(s.globeSize==null?100:s.globeSize,30,250)/100;
    const baseOf=T=>{ if(!T||!T.shape)return null; const bu=Math.min(0.24,(T.cell||0.2)*(T.shape==="cube"?0.7:0.78))*size, bs=0.34*size*(T.shape==="letter"?0.72:1)*Math.sqrt(48/Math.max(24,P.count)); return (bs+(bu-bs)*G.uni)*GU; };
    const base=baseOf(B), baseA=A?baseOf(A):null;   // a morph blends each card's base size and gap cap from the old shape to the new along its own progress, so nothing resizes once the shape lands (Peter, 15 Nov 2026)
    const corner=s.corner==null?0.1:s.corner, aspT=s.aspect||1, tw={p:[0,0,0],n:[0,0,1],vis:1};
    G.idx=G.idx||[]; G.at=G.at||[]; G.at.length=n;
    G.shown=G.shown||[]; G.shown.length=n; s._globeN=B.pts.length;
    const used=new Array(G.N).fill(0), gpos=[];
    for(let i=0;i<n;i++){
      if(lt<99)gTween(A,B,i,lt,tw); else { const b=B.pts[i]; tw.p[0]=b.p[0]; tw.p[1]=b.p[1]; tw.p[2]=b.p[2]; tw.n[0]=b.n[0]; tw.n[1]=b.n[1]; tw.n[2]=b.n[2]; tw.vis=1; tw.m=1; }
      G.shown[i]=G.shown[i]||{p:[0,0,0],n:[0,0,1]}; const sh=G.shown[i]; sh.p[0]=tw.p[0]; sh.p[1]=tw.p[1]; sh.p[2]=tw.p[2]; sh.n[0]=tw.n[0]; sh.n[1]=tw.n[1]; sh.n[2]=tw.n[2];
      const ci=i%G.N, g=G.groups[ci]; if(!g)continue; const slot=used[ci]++; if(slot>=g.cap)continue; (G.idx[ci]||(G.idx[ci]=[]))[slot]=i; G.at[i]=slot;   // card ↔ batch slot, for picking
      _gP.set(tw.p[0]*GU,tw.p[1]*GU,tw.p[2]*GU).applyQuaternion(_gQg); _gN.set(tw.n[0],tw.n[1],tw.n[2]).normalize().applyQuaternion(_gQg);
      _gU.set(0,1,0).applyQuaternion(_gQg); if(Math.abs(_gN.dot(_gU))>0.98)_gU.set(0,0,-1).applyQuaternion(_gQg);
      _gL.lookAt(_gN,_gZ.set(0,0,0),_gU); _gQc.setFromRotationMatrix(_gL); _gQc.slerp(_gQf,G.face);   // lie on the surface, or face the camera
      { const ct=cardTiltFor(i); if(ct&&(ct.x||ct.y||ct.z)){ _eT.set(ct.x,ct.y,ct.z); _qT.setFromEuler(_eT); _gQc.multiply(_qT); } }   // the shared Card tilt panel
      const vr=G.cardV[i]!=null?G.cardV[i]:(G.cardV[i]=0.7+gRng(7000+i*131)()*0.65), v=1+(vr-1)*G.rnd, nat=g.nat, asp=nat+(aspT-nat)*(1-G.rnd);
      const _nn=t=>(t&&t.nn>0)?t.nn*GU*0.94:Infinity, k=tw.m==null?1:tw.m, mix=(x,y)=>(x==null||!isFinite(x))?y:(y==null||!isFinite(y))?x:x+(y-x)*k;
      const capB=_nn(B.pts[i]), capA=(lt<99&&A)?_nn(A.pts[i]):null, cap=mix(capA,capB), bse=mix(baseA,base);
      let sc=Math.min(bse*v,cap)*ez(tw.vis);   // capped at the gap to the nearest neighbour
      const an=animState(Math.floor(i*12/Math.max(1,n)),now); let r=applyAnim(an.type,an.variant,an.e,{px:_gP.x,py:_gP.y,pz:_gP.z,sc,op:1,rz:0}); sc=r.sc*r.op; _gP.set(r.px,r.py,r.pz);
      { const dp=dispFor(i,now,_gP.x,_gP.y); if(dp){ _gP.y+=dp.dy; _gP.z+=dp.dz; } if(s.waveDepth)_gP.z+=waveZ(_gP.x,_gP.y); }   // the shared displacement and wave, per card
      if(i===G.hero&&ph.env>0){ _gP.lerp(_gCtr,ph.env*0.88); _gQc.slerp(_gQf,ph.env); sc*=1+ph.env*(0.62*GU*clamp((s.globeHeroSize==null?100:+s.globeHeroSize)/100,0.3,2.5)/Math.max(0.05*GU,base*v)-1); }
      const sx=asp>=1?sc:sc*asp, sy=asp>=1?sc/asp:sc;
      _gS.set(Math.max(1e-5,sx),Math.max(1e-5,sy),1); _gM.compose(_gP,_gQc,_gS); g.mesh.setMatrixAt(slot,_gM);
      const rx=asp<nat?asp/nat:1, ry=asp<nat?1:nat/asp, cr=g.geo.attributes.aCrop.array, sp=g.geo.attributes.aShape.array;   // crop the picture to the card's live shape
      cr[slot*4]=rx; cr[slot*4+1]=ry; const fp=gpos[ci]||(gpos[ci]=gPosOf(ci)); cr[slot*4+2]=(1-rx)*fp.x; cr[slot*4+3]=(1-ry)*(1-fp.y);   /* the crop window sits where Frame in card put it (Peter, 19 Nov 2026: reframing did nothing); v runs bottom-up */  sp[slot*4]=asp; sp[slot*4+1]=corner; sp[slot*4+2]=1; sp[slot*4+3]=0; }
    G.groups.forEach((g,ci)=>{ if(!g)return; g.mesh.count=Math.min(g.cap,used[ci]); g.mesh.instanceMatrix.needsUpdate=true; g.geo.attributes.aCrop.needsUpdate=true; g.geo.attributes.aShape.needsUpdate=true;
      if(g.live){ const t=g.mesh.material.map, im=t&&t.image; if(im&&im.__rev!==undefined){ if(t.__seenRev!==im.__rev){ t.__seenRev=im.__rev; t.needsUpdate=true; } } else if(t)t.needsUpdate=true; } });
    G.P=P; }
  // rotary: the drum turns continuously, so its phase (in slots) is behClock times a fixed rate and an export matches
  // the live loop, joining after N images. The card nearest the front is lit only while it is within half a slot of
  // centre and cuts on and off at that edge, no fade; the cards behind darken with depth. The drum is painted
  // back to front from the camera's side with a strict order instead of depth tested, so the loop joins exactly. The grid aims the
  // drum: receding cards lean towards the point in proportion to how far round they are, so the front card holds centre.
  const ROTARY_V=5, ROTARY_V_STEP=1.5, ROTARY_HOLD=0.5, ROTARY_DIM=0.5, ROTARY_AIM=0.6;   // ROTARY_V: the reference's pace, five cards a second at Speed 1. Step mode turns 1.5 cards a second, holding for half of each
  function rotaryRate(){ return (s.rotaryStep?ROTARY_V_STEP:ROTARY_V)*Math.max(0.05,s.rotarySpeed||1)*(s.pace||1); }   // slots per second through the front
  function rotaryPasses(){ const P=Math.max(1,Math.round(s.frames||1))/rotaryRate(); return s.rotaryRoam?Math.max(1,Math.round(2*Math.PI/PORTAL_ROAM_W/P)):1; }   // with Roam the loop runs whole passes of the bank until one lap of Portal's roam pace fits
  function rotaryRoamW(){ return 2*Math.PI*rotaryRate()/(rotaryPasses()*Math.max(1,Math.round(s.frames||1))); }   // exactly one lap per loop, so preview and export agree
  function placeRotary(now){ const K=cards.length; if(!K)return;
    const N=Math.max(1,Math.round(s.frames||1)), dir=s.direction||"down", vert=rotaryVertical(dir), sgn=(dir==="down"||dir==="left")?1:-1;
    const A=s.aspect||1, ch=s.cardSize, R=rotaryRadius(vert?ch:ch*A), tB=behClock*rotaryRate(), nn=Math.floor(tB), ph=s.rotaryStep?nn+easeFn(clamp((tB-nn-ROTARY_HOLD)/(1-ROTARY_HOLD),0,1)):tB, c=Math.round(ph), back=clamp(s.rotaryBack==null?1:s.rotaryBack,0,1), fade=clamp(s.rotaryFade||0,0,1), blend=fade>0||back<1;   // step: hold with the front card centred, then turn one card on the master curve; whole steps keep the loop joining after N
    const n=Math.min(K,Math.round(360/clamp(s.rotaryGap||14,ROTARY_GAP_MIN,ROTARY_GAP_MAX))), step=2*Math.PI/n;
    const S=(s.fitScale||1), HH=CAM_HALF_H/S, HW=HH*(camera.aspect||1);
    let ax=clamp(s.rotaryX==null?0.5:s.rotaryX,0,1), ay=clamp(s.rotaryY==null?0.5:s.rotaryY,0,1);
    if(s.rotaryRoam){ const th=behClock*rotaryRoamW(); ax=0.5+0.5*Math.sin(th); ay=0.5+0.5*Math.sin(2*th+0.9); }   // Portal's roam path
    s._portalA=[ax,ay];   // the host pad follows this, as on Portal
    const ox=(2*ax-1)*HW*ROTARY_AIM, oy=(1-2*ay)*HH*ROTARY_AIM, i0=c-(n>>1)+1;
    for(let k=n;k<K;k++)cards[k].visible=false;
    inner.updateWorldMatrix(true,false); const camZ=inner.worldToLocal(_vT.copy(camera.position)).z;   // flat cards are parallel, so the one whose plane is nearest the camera along z paints last, from any orbit
    let changed=false; for(let j=0;j<n;j++){ const i=i0+j, k=((i%n)+n)%n, ci=((i%N)+N)%N; if(meta[k].ci!==ci){ meta[k].ci=ci; changed=true; } }
    if(changed)retexture();
    for(let j=0;j<n;j++){ const i=i0+j, k=((i%n)+n)%n, m=cards[k], bm=m.userData.back, u=i-ph, a=u*step*sgn, lean=1-Math.cos(a), lit=Math.abs(u)<0.5;
      const shrink=1-2*(1-back)*Math.abs(Math.sin(a/2));   // Scale behind: the front card stays full size and the rest shrink twice as fast as the slider reads, down to nothing, fading out over the last stretch so no speck hangs off the end of the stack
      const along=R*Math.sin(a)*clamp(s.rotaryArc==null?1:s.rotaryArc,0.2,1),   // Arc height squashes the drum along the travel only, so the stack gets shorter while the cards and the fit stay put
            an=animState(Math.abs(i-c),now);
      const r=applyAnim(an.type,an.variant,an.e,{px:(vert?0:along)+ox*lean, py:(vert?along:0)+oy*lean, pz:R*(Math.cos(a)-1), sc:ch*Math.max(0,shrink), op:1, rz:0});
      m.visible=r.op>0.001&&shrink>0;
      m.position.set(r.px,r.py,r.pz); m.scale.set(r.sc*A,r.sc,1); setCardRot(m,0,0,r.rz,cardTiltFor(k));   // flat to camera, as in the reference: only the position follows the drum
      m.material.opacity=clamp(r.op*(lit?1:(1-fade*Math.abs(Math.sin(a/2)))*clamp(shrink/0.3,0,1)),0,blend?0.998:1);   // Fade behind: the lit card stays solid, the card at the very back fades by rotaryFade. With any fade or shrink every card goes in the blended pass (just under 1), or the opaque front card would paint first and the faded drum over it
      m.renderOrder=-Math.round(Math.abs(camZ-r.pz)*1000)*2+(u>0?1:0);   /* strict back-to-front: the pair either side of the front ties on depth, so the upcoming one wins by rule, not by object id (which rotates through the loop) */
      const b=lit?1:ROTARY_DIM*(0.3+0.35*(1+Math.cos(a))); m.material.color.setScalar(b);   // darker the further round; the far side stays faintly visible
      if(m.material.depthTest){ m.material.depthTest=false; m.material.depthWrite=false; if(bm){ bm.material.depthTest=false; bm.material.depthWrite=false; } }   // build() makes fresh materials, so this never reaches another layout
      if(bm)bm.material.color.setScalar(b); } }
  // image-repeater: one centred card whose image hard-cuts to the next every cutHold seconds, looping through all frames
  function placeRepeater(now,det){ const m=cards[0]; if(!m)return;
    const frames=Math.max(1,Math.round(s.frames||1)), hold=Math.max(0.05,s.cutHold||0.4), idx=Math.floor(behClock/hold)%frames;
    if(idx!==repIdx){ repIdx=idx; const ar=s.aspect||1, corner=s.corner==null?0.1:s.corner;
      const live=isLiveCard(idx); m.userData.live=live; const fs=frontSrc(idx,ar,corner); m.userData.cardScale=(fs&&fs._cardScale)||1; const of=m.material.map; m.material.map=(live?liveTex(fs):texFromSrc(applyGradient(fs,ar,corner,"front"))); tuneEdge(m.material,fs); m.material.needsUpdate=true; if(of&&!of.__shared)of.dispose();
      const bm=m.userData.back; if(bm){ const bs=backSrc(idx,ar,corner); const ob=bm.material.map; bm.material.map=(live?liveTex(bs):texFromSrc(applyGradient(bs,ar,corner,"back"))); tuneEdge(bm.material,bs); bm.material.needsUpdate=true; if(ob&&!ob.__shared)ob.dispose(); } }
    let sc=s.cardSize;
    if(s.repScale){ const cyc=hold*frames, cp=cyc>0?((behClock%cyc)/cyc):0, amt=Math.max(0,s.repScaleAmt||0.4), prog=s.repScaleStep?(idx/Math.max(1,frames-1)):cp; sc*=(s.repScale===2)?(1+amt*(1-prog)):(1+amt*prog); } // continuous ramp (cp) or per-image steps (idx); up base→large (1+amt·prog) / down large→base (1+amt·(1-prog)), the time-inverse of up
    const an=animState(0,now), r=applyAnim(an.type,an.variant,an.e,{px:0,py:0,pz:0,sc:sc,op:1,rz:0});
    let rsx=0,rsy=0,rsz=0;   // card rotation: per-axis rates — stepped with each cut, or continuous turns per image cycle
    if(s.repSpinX||s.repSpinY||s.repSpinZ){
      if(s.repSpinStep){ const a=(s.repSpinAngle||90)*Math.PI/180*idx; rsx=a*(s.repSpinX||0); rsy=a*(s.repSpinY||0); rsz=a*(s.repSpinZ||0); }
      else { const cyc=hold*frames, tp=cyc>0?behClock/cyc:0, rr=v=>det?Math.round(v||0):(v||0);   // det: whole turns per cycle so a seamless loop joins
        rsx=2*Math.PI*rr(s.repSpinX)*tp; rsy=2*Math.PI*rr(s.repSpinY)*tp; rsz=2*Math.PI*rr(s.repSpinZ)*tp; } }
    m.position.set(r.px,r.py,r.pz); m.scale.set(r.sc*s.aspect,r.sc,1); setCardRot(m,rsx,rsy,r.rz+rsz,cardTiltFor(0));
    m.material.opacity=clamp(r.op,0,1); m.renderOrder=0;
  }
  // 2D physics: cards face camera and bounce off the frame walls and each other; gravity optional. Sim runs in inner-local units so cards stay inside the visible frame.
  let phys=null;
  function physBounds(){ const S=(s.viewScale||1)*(s.fitScale||1)||1, hh=CAM_HALF_H/S; return {hw:hh*(camera.aspect||1), hh}; }
  function initPhys(){ const b=physBounds(), sp=s.physSpeed||4; phys=cards.map(()=>{ const rf=(Math.random()*2-1); return { x:(Math.random()*2-1)*b.hw*0.7, y:(Math.random()*2-1)*b.hh*0.7, vx:(Math.random()*2-1)*sp, vy:(Math.random()*2-1)*sp, rf, sc:0.1, rot:(Math.random()*2-1)*0.4, av:(Math.random()*2-1)*0.3 }; }); }   // rf = stored size variance factor so cardSize/variance sliders apply live; rot/av = in-plane spin
  function placePhysics(now,dt){ if(!phys||phys.length!==cards.length)initPhys();
    if(phys._sp==null)phys._sp=s.physSpeed; else if(phys._sp!==s.physSpeed){ const r=(s.physSpeed||0.0001)/(phys._sp||0.0001); phys.forEach(p=>{p.vx*=r;p.vy*=r;}); phys._sp=s.physSpeed; } // Speed slider rescales live velocities
    const b=physBounds(), g=(s.gravity||0)*(s.gravity||0)*16, rest=clamp(s.restitution==null?0.9:s.restitution,0,1), dtc=(paused&&!exportDriving)?0:Math.min(dt||0.016,0.033);   /* paused live = truly frozen (dt 0 was resurrected by the ||0.016 fallback and the sim ran on); an export drives with dt 0 deliberately and keeps its step */ // gravity slider 0..1, squared → gentle low end (the smallest values barely pull)
    const ga=(s.gravityDir==null?90:s.gravityDir)*D2R, gx=g*Math.cos(ga), gy=-g*Math.sin(ga);   // dial in screen degrees (90 = down); +y screen-down maps to world -y
    const spin=s.physSpin!==false, Ftarget=(s.physForce||0)*9, VMAX=18;   // Force = directionless energy: maintain each card's speed toward a target along its own heading (keeps them gliding, no wobble); VMAX caps runaway
    for(let i=0;i<phys.length;i++){ const p=phys[i]; p.sc=Math.max(0.1,s.cardSize*(1+p.rf*(s.randScale||0))); p.vx+=gx*dtc; p.vy+=gy*dtc;
      if(Ftarget>0){ const sp=Math.hypot(p.vx,p.vy); if(sp<0.05){ const a=Math.random()*Math.PI*2; p.vx+=Math.cos(a)*Ftarget*0.5; p.vy+=Math.sin(a)*Ftarget*0.5; } else if(sp<Ftarget){ const k=1+Math.min(1,(Ftarget-sp)/Ftarget)*2.2*dtc; p.vx*=k; p.vy*=k; } }
      const v2=p.vx*p.vx+p.vy*p.vy; if(v2>VMAX*VMAX){ const k=VMAX/Math.sqrt(v2); p.vx*=k; p.vy*=k; }
      p.x+=p.vx*dtc; p.y+=p.vy*dtc; if(spin){ p.av*=0.985; p.rot+=p.av*dtc; } else { p.rot=0; }
      const hw=0.5*p.sc*s.aspect, hh=0.5*p.sc, cc=Math.abs(Math.cos(p.rot)), sn=Math.abs(Math.sin(p.rot)), hwc=hw*cc+hh*sn, hhc=hw*sn+hh*cc;   // rotation-aware AABB so a spun card never poke past the wall
      if(p.x<-b.hw+hwc){p.x=-b.hw+hwc;p.vx=Math.abs(p.vx)*rest;if(spin)p.av+=p.vy*0.04;} else if(p.x>b.hw-hwc){p.x=b.hw-hwc;p.vx=-Math.abs(p.vx)*rest;if(spin)p.av-=p.vy*0.04;}
      if(p.y<-b.hh+hhc){p.y=-b.hh+hhc;p.vy=Math.abs(p.vy)*rest;if(spin)p.av-=p.vx*0.04;} else if(p.y>b.hh-hhc){p.y=b.hh-hhc;p.vy=-Math.abs(p.vy)*rest;if(spin)p.av+=p.vx*0.04;} }
    for(let i=0;i<phys.length;i++)for(let j=i+1;j<phys.length;j++){ const a=phys[i],c=phys[j];
      let dx=c.x-a.x, dy=c.y-a.y, dist=Math.hypot(dx,dy)||0.0001; const al=Math.atan2(dy,dx);
      const supp=(p)=>{ const hw=0.5*p.sc*s.aspect, hh=0.5*p.sc, rr=(s.corner||0)*0.5*p.sc*Math.min(s.aspect,1), ihw=Math.max(0,hw-rr), ihh=Math.max(0,hh-rr); return ihw*Math.abs(Math.cos(al-p.rot))+ihh*Math.abs(Math.sin(al-p.rot))+rr; };   // rounded-rect support: inset box projection + corner radius (corner 0 = sharp rect, corner 1 = circle)
      const sa=supp(a), sb=supp(c), min=sa+sb;
      if(dist<min){ const nx=dx/dist, ny=dy/dist, ov=(min-dist)/2; a.x-=nx*ov; a.y-=ny*ov; c.x+=nx*ov; c.y+=ny*ov;
        const vn=(c.vx-a.vx)*nx+(c.vy-a.vy)*ny; if(vn<0){ const imp=-(1+rest)*vn/2; a.vx-=imp*nx; a.vy-=imp*ny; c.vx+=imp*nx; c.vy+=imp*ny;
          if(spin){ const tang=(c.vx-a.vx)*(-ny)+(c.vy-a.vy)*nx; a.av-=tang*0.06; c.av+=tang*0.06; } } } } // equal-mass elastic; impact's tangential component imparts spin (when spin on)
    for(let i=0;i<phys.length;i++){ const p=phys[i]; p.av=clamp(p.av,-6,6); const m=cards[i], an=animState(i,now), r=applyAnim(an.type,an.variant,an.e,{px:p.x,py:p.y,pz:0,sc:p.sc,op:1,rz:p.rot});
      m.position.set(r.px,r.py,r.pz); m.scale.set(r.sc*s.aspect,r.sc,1); setCardRot(m,0,0,r.rz,0); m.material.opacity=clamp(r.op,0,1); m.renderOrder=i; }
  }
  // ribbon/helix: a multi-column band that twists around the vertical axis and scrolls vertically; cards face camera through the front of the twist
  function placeHelix(now){
    const N=cards.length, cols=Math.max(1,s.cols||2), rows=Math.ceil(N/cols), vGap=s.helixGap||1.1, colGap=s.helixWidth||1.3, twist=(s.helixTwist==null?60:s.helixTwist)*D2R;
    const cardW=(s.cardSize||1)*(s.aspect||1), colPitch=Math.max(colGap, cardW+0.02);   // floor the column pitch at the card width → columns can't overlap regardless of card size, content aspect or frame format
    const span=Math.max(1,rows*vGap), dir=s.direction==="reverse"?-1:1, fade=vGap*1.1;
    const stepped=!!s.helixStep, hold=s.hold||1, trans=Math.max(0.001,s.transition||0.5), period=hold+trans, stag=clamp(s.helixStagger||0,0,1);   // step mode: advance one row per period, eased; stagger cascades the step down the rows
    const tB=behClock*(s.pace||1), nn=Math.floor(tB/period), loc=tB-nn*period, contScroll=behClock*(s.speed||0)*5*dir*(s.pace||1);
    for(let i=0;i<N;i++){ const m=cards[i], col=i%cols, row=Math.floor(i/cols);
      let scroll; if(stepped){ const fr2=(rows>1?row/rows:0), dr=clamp(s.drift||0,0,1);
        const fD2=dir>0?fr2:(rows>1?(rows-1-row)/rows:0), o=fD2*stag*Math.max(0.05,1-(s.cardSize||1)/Math.max(0.01,vGap)-0.1)*(2/easeSlope)*trans*trans/period;
        const tt=tB-o, nn2=Math.floor(tt/period), loc2=tt-nn2*period;
        scroll=(nn2+easeFn(clamp((loc2-hold)/trans,0,1))*(1-dr)+(loc2/period)*dr)*vGap*dir; } else scroll=contScroll;
      let y=row*vGap - scroll; y=((y+span/2)%span+span)%span - span/2;   // wrap into [-span/2, span/2] for a seamless loop
      const lx=(col-(cols-1)/2)*colPitch, theta=y*twist, px=lx*Math.cos(theta), pz=lx*Math.sin(theta);
      const op=clamp((span/2-Math.abs(y))/fade,0,1);   // fade in/out at the wrap seam
      const an=animState(i,now), r=applyAnim(an.type,an.variant,an.e,{px,py:y,pz,sc:s.cardSize,op,rz:0});
      m.position.set(r.px,r.py,r.pz); m.scale.set(r.sc*s.aspect,r.sc,1); setCardRot(m,0,theta,0,cardTiltFor(i)); m.material.opacity=clamp(r.op,0,1); m.renderOrder=Math.round(pz*100); }
  }
  // ribbon: a conveyor belt — cards run down the front, fold over the bottom roller, up the back, fold over the top; seamless loop. Each card's mesh is bent along the belt so it curves round the folds; cards tile edge-to-edge.
  function beltAt(p,H,R,total){ p=((p%total)+total)%total; const PI=Math.PI; if(p<H)return [H/2-p,R]; if(p<H+PI*R){ const a=(p-H)/R; return [-H/2-R*Math.sin(a), R*Math.cos(a)]; } if(p<2*H+PI*R)return [-H/2+(p-(H+PI*R)),-R]; const a=(p-(2*H+PI*R))/R; return [H/2+R*Math.sin(a), -R*Math.cos(a)]; }
  function placeRibbon(now){
    const N=cards.length, cols=Math.max(1,s.ribCols||2), rows=Math.ceil(N/cols), H=Math.max(0.2,s.ribRun||4), R=Math.max(0.1,s.ribRadius||0.9), gap=Math.max(0,s.ribGap||0), stag=(s.ribStagger==null?0.5:s.ribStagger);
    const total=2*H+2*Math.PI*R, dir=s.direction==="reverse"?-1:1, pitch=total/rows, cardLen=Math.max(0.05, pitch-gap), cardW=cardLen*s.aspect, colPitch=cardW+gap;   // card fills its pitch minus the gap → gap 0 butts exactly; aspect preserved; even gap along belt + across columns
    const twist=s.ribTwist||0;   // turns of surface twist over one belt loop (0 = flat)
    let scroll;
    if(s.ribStep){ const hold=s.hold||1, trans=s.transition||0.5, period=hold+trans, tB=behClock*(s.pace||1), step=pitch*(s.stepSize||1); const nn=Math.floor(tB/period), loc=tB-nn*period, pp=loc<hold?0:clamp((loc-hold)/trans,0,1); scroll=(nn+easeFn(pp))*step*dir; }   // step: advance stepSize card-pitches per hold+transition, eased
    else scroll=behClock*(s.speed||0)*5*dir*(s.pace||1);   // continuous smooth scroll
    for(let i=0;i<N;i++){ const m=cards[i], col=i%cols, row=Math.floor(i/cols);
      const pc=row*pitch + scroll + col*pitch*stag, xCol=(col-(cols-1)/2)*colPitch;   // per-column stagger (Column stagger slider): 0 = aligned, 0.5 = half-pitch brick; integer multiples wrap so adjacent columns differ
      const an=animState(i,now), op=applyAnim(an.type,an.variant,an.e,{px:0,py:0,pz:0,sc:1,op:1,rz:0}).op;
      const pos=m.geometry.attributes.position, base=m.geometry.userData.base||(m.geometry.userData.base=pos.array.slice());
      for(let v=0;v<pos.count;v++){ const ox=base[v*3], oy=base[v*3+1], p=pc-oy*cardLen, bp=beltAt(p,H,R,total), by=bp[0], bz=bp[1], w=xCol+ox*cardW;   // -oy so the front run's normal faces the camera
        if(twist){ const e=0.01, ba=beltAt(p-e,H,R,total), bb=beltAt(p+e,H,R,total); let ty=bb[0]-ba[0], tz=bb[1]-ba[1]; const tl=Math.hypot(ty,tz)||1; ty/=tl; tz/=tl; const th=twist*Math.PI*(1-Math.cos(2*Math.PI*(((p%total)+total)%total)/total)), c=Math.cos(th), sn=Math.sin(th); pos.setXYZ(v, w*c, by+w*sn*tz, bz-w*sn*ty); }   // seamless twist: rises to a peak mid-loop and returns to 0 at the join → no seam tear; twist = peak turns
        else pos.setXYZ(v, w, by, bz); }
      pos.needsUpdate=true; m.position.set(0,0,0); m.quaternion.identity(); m.scale.set(1,1,1);
      const [,midz]=beltAt(pc,H,R,total); m.material.opacity=clamp(op,0,1); m.renderOrder=Math.round(midz*100); }
  }

  // cubic placement: belt cards are bent along the belt in cell units (the Ribbon's vertex technique); the along-axis
  // of a card is its width for vertical belts (cards travel left/right on the front) and its height for horizontal
  // belts (up/down). Cap cards are flat planes on the two remaining faces.
  // Rubic (Peter, 2026-09-22): the cards are rigid pieces. A move turns one layer a quarter turn about the X or Y
  // axis; the pieces in that layer take the rotation into their position and orientation, so after the move they
  // sit in new slots on new faces and the next move reads the layers from where the pieces now are — a puzzle cube.
  // Fixed modes turn one axis's layers in order (four passes = home); Random scrambles across both axes and then
  // plays the scramble backwards, so the loop closes. The inside is one solid body in the back face colour, so a
  // turning layer shows the cube's colour in the seam. Rubic forces a true cube: layers must map onto each other.
  const _rb={ key:"", home:[], cur:[], bh:[], bc:[], mv:0, moves:[], len:0 }; let cubeBody=null;
  function cubicSlabColor(){ try{ const c=backSrc(0,1,0); if(!c||!c.getContext)return null; const g=c.getContext("2d"), d=g.getImageData(Math.floor(c.width/2),Math.floor(c.height/2),1,1).data; if(d[3]<10)return null; return (d[0]<<16)|(d[1]<<8)|d[2]; }catch(_){ return null; } }
  function cubicBody(on){ if(cubeBody)cubeBody.visible=!!on; }
  function rubicBodies(n,cp){ if(!cubeBody){ cubeBody=new THREE.Group(); cubeBody.renderOrder=-10; inner.add(cubeBody); } const key=n+"|"+cp.toFixed(4);
    if(cubeBody.userData.key!==key){ cubeBody.userData.key=key; while(cubeBody.children.length)cubeBody.remove(cubeBody.children[0]); if(cubeBody.userData.geo)cubeBody.userData.geo.dispose(); const geo=new THREE.BoxGeometry(cp,cp,cp); cubeBody.userData.geo=geo; if(!cubeBody.userData.mat)cubeBody.userData.mat=new THREE.MeshBasicMaterial({color:0x1c1c20,polygonOffset:true,polygonOffsetFactor:2,polygonOffsetUnits:2});   /* the pieces are flush with the cards, so the depth offset keeps the cards on top */
      _rb.bh=[]; _rb.bc=[]; for(let i=0;i<n;i++)for(let j=0;j<n;j++)for(let k=0;k<n;k++){ if(n>2&&i>0&&i<n-1&&j>0&&j<n-1&&k>0&&k<n-1)continue; const m=new THREE.Mesh(geo,cubeBody.userData.mat); cubeBody.add(m); const q=new THREE.Vector3((i-(n-1)/2)*cp,((n-1)/2-j)*cp,((n-1)/2-k)*cp); _rb.bh.push({p:q,q:new THREE.Quaternion()}); _rb.bc.push({p:q.clone(),q:new THREE.Quaternion()}); } }   // one solid piece per outer cell, so a turning layer takes its own core along and the seam reads as the cube's colour
    const col=cubicSlabColor(), fb=(lightBgFn&&lightBgFn())?0xd9d9de:0x1c1c20; cubeBody.userData.mat.color.setHex(col==null?fb:col); cubeBody.visible=true; }
  function cubicLayers(n,which){ const all=[]; for(let r=0;r<n;r++)all.push(r); if(which==="first")return [0]; if(which==="last")return [n-1]; if(which==="ends")return n>1?[0,n-1]:[0]; if(which==="middle"){ const m=all.slice(1,-1); return m.length?m:all; } return all; }   // which layers take turns in the fixed modes
  function rubicMoves(n,mode,axisPref,seed){ const out=[]; const hash=i=>{ const x=Math.sin((i+1)*127.1+seed*311.7)*43758.5453; return x-Math.floor(x); };
    if(mode==="random"){ const M=Math.max(4,2*n+2); let last=-1; for(let i=0;i<M;i++){ let a=hash(i*3)<0.5?"x":"y", L=Math.floor(hash(i*3+1)*n); if(a+L===last){ L=(L+1)%n; } last=a+L; out.push({a,L,d:hash(i*3+2)<0.5?1:-1}); } for(let i=M-1;i>=0;i--)out.push({a:out[i].a,L:out[i].L,d:-out[i].d}); return out; }   // scramble, then the exact reverse
    const LY=cubicLayers(n,mode), a=axisPref==="columns"?"x":"y"; for(let pass=0;pass<4;pass++)for(let k=0;k<LY.length;k++)out.push({a,L:LY[k],d:1}); return out; }
  function placeRubic(now,det,sp){ const {n}=sp, size=sp.H, cp=size/n, g=clamp(s.cubeGap||0,0,0.6)*cp, cs=Math.max(0.02,cp-g), hold=s.hold||1, trans=Math.max(0.05,s.transition||0.8), period=hold+trans, sgn=(s.direction==="reverse")?-1:1;
    const mode=s.rubicLayer||"all", key=[n,size.toFixed(3),mode,s.cubeDir==="up"?"c":"r",cards.length].join("|");
    if(_rb.key!==key){ _rb.key=key; _rb.home=[]; _rb.cur=[]; _rb.mv=0; _rb.moves=rubicMoves(n,mode,s.cubeDir==="up"?"columns":"rows",7); _rb.len=_rb.moves.length; rubicBodies(n,cp); for(let i=0;i<_rb.bc.length;i++){ _rb.bc[i].p.copy(_rb.bh[i].p); _rb.bc[i].q.copy(_rb.bh[i].q); }
      const FQ=[new THREE.Quaternion(), new THREE.Quaternion().setFromAxisAngle(_vY,Math.PI/2), new THREE.Quaternion().setFromAxisAngle(_vY,Math.PI), new THREE.Quaternion().setFromAxisAngle(_vY,-Math.PI/2), new THREE.Quaternion().setFromAxisAngle(_vX,-Math.PI/2), new THREE.Quaternion().setFromAxisAngle(_vX,Math.PI/2)];   // front, right, back, left, top, bottom
      for(let i=0;i<cards.length;i++){ const d=meta[i], f=d.face||0, u=((d.fc||0)-(n-1)/2)*cp, v=((n-1)/2-(d.fr||0))*cp; const p=new THREE.Vector3(u,v,size/2).applyQuaternion(FQ[f]); _rb.home.push({p,q:FQ[f].clone()}); _rb.cur.push({p:p.clone(),q:FQ[f].clone()}); } }
    const tB=behClock*(s.pace||1)*(s._rubicK||1), mvRaw=Math.floor(tB/period), mv=((mvRaw%_rb.len)+_rb.len)%_rb.len, loc=tB-mvRaw*period, pp=loc<hold?0:clamp((loc-hold)/trans,0,1);
    const layerOf=(m,c)=>clamp(Math.round((n-1)/2-(m.a==="x"?c.p.x:c.p.y)/cp),0,n-1);   /* the cap faces sit half a cell beyond the outer layer, so a band test lands on the boundary; rounding folds them into the end layers */
    const apply=(m,ang)=>{ const ax=m.a==="x"?_vX:_vY; _qT.setFromAxisAngle(ax,ang); const turn=c=>{ if(layerOf(m,c)===m.L){ c.p.applyQuaternion(_qT); c.q.premultiply(_qT); } }; _rb.cur.forEach(turn); _rb.bc.forEach(turn); };
    if(mv<_rb.mv){ for(let i=0;i<cards.length;i++){ _rb.cur[i].p.copy(_rb.home[i].p); _rb.cur[i].q.copy(_rb.home[i].q); } for(let i=0;i<_rb.bc.length;i++){ _rb.bc[i].p.copy(_rb.bh[i].p); _rb.bc[i].q.copy(_rb.bh[i].q); } _rb.mv=0; }   // the clock went back (a deterministic render): replay from home
    while(_rb.mv<mv){ const m=_rb.moves[_rb.mv]; apply(m,m.d*sgn*Math.PI/2); _rb.mv++; }
    const m=_rb.moves[mv], ang=easeFn(pp)*m.d*sgn*Math.PI/2, ax=m.a==="x"?_vX:_vY; _qT.setFromAxisAngle(ax,ang);
    for(let i=0;i<cards.length;i++){ const mesh=cards[i], c=_rb.cur[i], an=animState(i,now), r=applyAnim(an.type,an.variant,an.e,{px:0,py:0,pz:0,sc:1,op:1,rz:0}); const moving=layerOf(m,c)===m.L;
      _vT.copy(c.p); if(moving)_vT.applyQuaternion(_qT); mesh.position.copy(_vT); mesh.quaternion.copy(c.q); if(moving)mesh.quaternion.premultiply(_qT);
      if(mesh.geometry.userData.base){ const pos=mesh.geometry.attributes.position, base=mesh.geometry.userData.base; for(let v=0;v<pos.count;v++)pos.setXYZ(v,base[v*3],base[v*3+1],base[v*3+2]); pos.needsUpdate=true; mesh.geometry.boundingSphere=null; }   // a belt card bent last frame goes flat again
      mesh.scale.set(cs*r.sc,cs*r.sc,1); mesh.material.opacity=clamp(r.op,0,1); mesh.renderOrder=Math.round(_vT.z*100); }
    rubicBodies(n,cp); for(let i=0;i<_rb.bc.length;i++){ const c=_rb.bc[i], mesh=cubeBody.children[i], moving=layerOf(m,c)===m.L; _vT.copy(c.p); if(moving)_vT.applyQuaternion(_qT); mesh.position.copy(_vT); mesh.quaternion.copy(c.q); if(moving)mesh.quaternion.premultiply(_qT); } }
  function placeCubic(now,det){ const sp=cubicSpecOf(s.perFace,s.aspect,s.cardSize,s.cubeDir); const {n,W,H,D,vertical,belt,C,fp,cellDist}=sp; if(cards.length<sp.count)return; bCubeKey=sp.key;
    if(s.rubic){ placeRubic(now,det,sp); return; } cubicBody(false);   // (sp is a true cube under Rubic: buildLive passes aspect 1)
    const cross=vertical?H:W, crossPitch=cross/n, g=clamp(s.cubeGap||0,0,0.6)*Math.min(fp,crossPitch), gf=g/fp, cc=Math.max(0.02,crossPitch-g), E=0, snapR=(1-gf)/CUBIC_SEG*0.5;   // no lift: with no body there is nothing to sit clear of, and any lift opens a mitre gap along the edges. snapR: half a segment in cell units
    const dir=(s.cubeDir==="right"||s.cubeDir==="up")?1:-1, vel=(s._cubeScrollV!=null?s._cubeScrollV:(s.scrollSpeed||0)*2*(s.pace||1)), scrollCells=behClock*vel*dir/fp, off=clamp(s.rowOffset||0,0,1)*0.5, rsv=Math.round(clamp(s.rowSpeed||0,0,1)*4)/4;
   // Row speed: each strip runs at 1 + rsv x its index (quarter steps, so every strip is back in step within four belt loops and the export still joins)
    for(let i=0;i<cards.length;i++){ const m=cards[i], d=meta[i], an=animState(i,now);
      if(d.belt!=null){ const r=applyAnim(an.type,an.variant,an.e,{px:0,py:0,pz:0,sc:1,op:1,rz:0}), cellC=d.k+0.5+scrollCells*(1+rsv*d.belt)+d.belt*off, cpos=((n-1)/2-d.belt)*crossPitch;   // cell k spans [k, k+1]: at rest every card sits on a face slot
        const pos=m.geometry.attributes.position, base=m.geometry.userData.base||(m.geometry.userData.base=pos.array.slice());
        const uvA=m.geometry.attributes.uv, sMid=cellDist(cellC), uSpan=fp*(1-gf);   // the picture is laid in belt distance at the front's scale, so a shorter end face shows a centred crop instead of a squash (Peter, 2026-10-11)
        for(let v=0;v<pos.count;v++){ const ox=base[v*3], oy=base[v*3+1], along=vertical?ox:oy, acrs=vertical?oy:ox; let cu=cellC+along*(1-gf); { const cn=Math.round(cu/n)*n; if(Math.abs(cu-cn)<snapR)cu=cn; }   // the vertex nearest an edge lands exactly on it, so the crease never rides a chord across the corner (the edge jitter)
          const sv=cellDist(cu), q=belt.at(sv); let u=q[0]+q[2]*E, w=q[1]+q[3]*E; const c2=cpos+acrs*cc;
          let ds=sv-sMid; ds-=Math.round(ds/belt.L)*belt.L; if(vertical) uvA.setX(v,0.5+ds/uSpan); else uvA.setY(v,0.5+ds/uSpan);
          if(vertical) pos.setXYZ(v, u, c2, w); else pos.setXYZ(v, c2, u, w); }
        pos.needsUpdate=true; uvA.needsUpdate=true; m.geometry.boundingSphere=null; m.position.set(0,0,0); m.quaternion.identity(); m.scale.set(1,1,1);
        m.material.opacity=clamp(r.op,0,1); const mid=belt.at(cellDist(cellC)); m.renderOrder=Math.round(mid[1]*100); }
      else { const px=W/n, pz=D/n, py=H/n; let x=0,y=0,z=0,cw=1,ch=1;
        if(vertical){ const top=d.cap===0; x=(d.gc-(n-1)/2)*px; z=((n-1)/2-d.gr)*pz; y=(top?1:-1)*(H/2+E); cw=Math.max(0.02,px-g); ch=Math.max(0.02,pz-g); }
        else { const right=d.cap===0; y=((n-1)/2-d.gr)*py; z=(right?-1:1)*(d.gc-(n-1)/2)*pz; x=(right?1:-1)*(W/2+E); cw=Math.max(0.02,pz-g); ch=Math.max(0.02,py-g); }
        const r=applyAnim(an.type,an.variant,an.e,{px:x,py:y,pz:z,sc:1,op:1,rz:0});
        m.position.set(r.px,r.py,r.pz); m.scale.set(cw*r.sc,ch*r.sc,1);
        { const A=s.aspect||1, ca=cw/ch, fx=ca<A?ca/A:1, fy=ca>A?A/ca:1, ck=fx.toFixed(4)+"|"+fy.toFixed(4);   // a cap cell off the card's aspect shows a centred crop, not a squash
          if(m.userData.cropK!==ck&&!(m.geometry===geo&&fx===1&&fy===1)){ if(m.geometry===geo){ m.geometry=geo.clone(); const b=m.userData.back; if(b&&b.geometry===geo)b.geometry=m.geometry; }
            const uv=m.geometry.attributes.uv, bu=geo.attributes.uv.array; for(let v=0;v<uv.count;v++)uv.setXY(v,0.5+(bu[v*2]-0.5)*fx,0.5+(bu[v*2+1]-0.5)*fy); uv.needsUpdate=true; m.userData.cropK=ck; } }
        if(vertical) setCardRot(m,(d.cap===0?-1:1)*Math.PI/2,0,r.rz,null); else setCardRot(m,0,(d.cap===0?1:-1)*Math.PI/2,r.rz,null);
        m.material.opacity=clamp(r.op,0,1); m.renderOrder=Math.round(z*100); } } }
  const _procMat = new THREE.Matrix4(), _procPos = new THREE.Vector3(), _procQuat = new THREE.Quaternion(), _procScl = new THREE.Vector3();
  function placeProcedural(now){
    const tpl = getAlignTemplate(s.alignId);
    if(!tpl) return;
    const P = {};
    for (const pr of tpl.params || []) { if (pr && pr.key) P[pr.key] = pr.def ?? 0; }
    if (s.alignParams) Object.assign(P, s.alignParams);
    const baseN = tpl.fixedN ? tpl.n : Math.max(1, Math.round(Number(P.count || tpl.n || 8)));
    const dur = Math.max(0.5, alignTemplateDuration(tpl, P));
    const speed = Math.max(0.05, Number(P.speed ?? 1)) * (s.pace || 1);
    const dir = s.direction === "reverse" ? -1 : 1;
    let p = alignWrap((behClock * speed) / dur, 1);
    if (dir < 0) p = alignWrap(1 - p, 1);
    const asp = s.aspect || tpl.rawAspect || 1;
    const h = (tpl.cardH || 0.8) * (s.cardSize || 1);
    const w = h * asp;
    const fA = camera.aspect || aspectRatio(format);
    const fov = tpl.fov || 32;
    const D = 1 / Math.tan((fov * Math.PI) / 360);
    const E = {
      p, n: baseN, m: cards.length, asp: fA, w, h, D,
      vx: fA * 1.45, vy: 1.45,
      rnd: (idx, k) => alignHash(idx + 1, k + 7, 1),
      ez: alignEase[P.ease] || alignEase.inOutQuint,
      hold: Number(P.hold ?? 0.45),
    };
    if (tpl.fill) {
      const F = tpl.fill(P, E);
      if (F) Object.assign(E, F);
    }
    let camOffX = 0, camOffY = 0, camOffZ = 0, camScale = 1;
    if (tpl.camera) {
      try {
        const c0 = tpl.camera(P, E);
        if (c0 && Array.isArray(c0.target)) {
          camOffX = -(c0.target[0] || 0);
          camOffY = -(c0.target[1] || 0);
          camOffZ = -(c0.target[2] || 0);
        }
        if (c0 && Array.isArray(c0.eye)) {
          const ex = c0.eye[0] || 0, ey = c0.eye[1] || 0, ez = c0.eye[2];
          camOffX -= ex * 0.35;
          camOffY -= ey * 0.35;
          if (Number.isFinite(ez) && ez > 0.25 && E.D > 0) {
            camScale = clamp(E.D / ez, 0.4, 2.2);
          }
        }
      } catch (_) {}
    }
    const K = CAM_HALF_H * 0.86 * camScale;
    const inE = inActive ? inEnv(now) : 1;
    for(let i=0;i<cards.length;i++){
      const m = cards[i];
      const L = tpl.layout(i, P, E) || {};
      const ai = L.aspect || asp;
      const hi = (L.h || h) * K;
      const wi = (L.w || (hi / K) * ai) * K;
      const sc = Number.isFinite(L.s) ? L.s : 1;
      const rawM = L.m || alignMat4.model(L.x || 0, L.y || 0, L.z || 0, L.rx || 0, L.ry || 0, L.rz || 0, 1, 1);
      _procMat.fromArray(rawM);
      _procMat.decompose(_procPos, _procQuat, _procScl);
      const px = (_procPos.x + camOffX) * K;
      const py = (_procPos.y + camOffY) * K;
      const pz = (_procPos.z + camOffZ) * K;
      if (!Number.isFinite(px) || !Number.isFinite(py) || !Number.isFinite(pz)) {
        m.visible = false;
        continue;
      }
      m.position.set(px, py, pz);
      m.quaternion.copy(_procQuat);
      m.scale.set(
        Math.max(0.001, wi * sc * (_procScl.x || 1)),
        Math.max(0.001, hi * sc * (_procScl.y || 1)),
        1,
      );
      const op = clamp((Number.isFinite(L.o) ? L.o : 1) * inE, 0, 1);
      m.visible = op > 0.01;
      m.material.opacity = op;
      const br = clamp(Number.isFinite(L.b) ? L.b : 1, 0.15, 1.2);
      if (m.material.color) m.material.color.setRGB(br, br, br);
      if (m.userData.back && m.userData.back.material && m.userData.back.material.color) {
        m.userData.back.material.color.setRGB(br, br, br);
      }
      m.renderOrder = Math.round((Number.isFinite(L.zBias) ? L.zBias : 0) * 100);
      const bx = Number.isFinite(L.bend) ? L.bend : 0;
      const by = Number.isFinite(L.bendY) ? L.bendY : 0;
      if (bx || by || m.userData.procBent) {
        let g = m.geometry, pa = g && g.attributes && g.attributes.position;
        if (pa) {
          if ((bx || by) && pa.count < 9) {
            const ng = new THREE.PlaneGeometry(1, 1, 14, 14);
            ng.computeBoundingSphere();
            if (ng.boundingSphere) ng.boundingSphere.radius += 2;
            m.geometry = ng; m.frustumCulled = false;
            if (m.userData.back) { m.userData.back.geometry = ng; m.userData.back.frustumCulled = false; }
            g = ng; pa = ng.attributes.position;
          }
          const ar = pa.array;
          if (bx || by) {
            const kw = clamp(bx, -3, 3) * 0.35;
            const kh = clamp(by, -3, 3) * 0.35;
            for (let vi = 0; vi < pa.count; vi++) {
              const vx = ar[vi * 3], vy = ar[vi * 3 + 1];
              ar[vi * 3 + 2] = -(vx * vx - 1 / 12) * kw - (vy * vy - 1 / 12) * kh;
            }
            m.userData.procBent = true;
          } else {
            for (let vi = 0; vi < pa.count; vi++) ar[vi * 3 + 2] = 0;
            m.userData.procBent = false;
          }
          pa.needsUpdate = true;
        }
      }
    }
  }
  function frame(){ raf=requestAnimationFrame(frame);
    if(exportDriving) return;   // a deterministic export owns the clock: it calls renderAt(t) per frame. A wall-clock paint here would run entranceP/outActive to completion (inStart/outStart are on the EXPORT clock, base 0) and kill the in/out animations before the first exported frame.
    const now=performance.now()/1000;
    // the loop clock always advances — it runs continuously through entrance, loop and exit; in/out blend on top
    let dt=now-_lastFrameT; _lastFrameT=now; if(!(dt>0&&dt<0.1)) dt=0.016;
    dt*=timeScale;
    if(paused) dt=0;   // freeze the behaviour clock (still renders the held frame)
    behClock += dt;
    paint(now, dt, false);
  }
  // render the current state. det = deterministic (driven by an exact behClock, for seamless-loop export):
  // continuous spin + orbit are computed from behClock instead of accumulating, so frame i sits at an exact cycle position.
  function renderAt(t){ behClock=t; manual=0; manualV=0; paint(t, 0, true); return api; }
  function paint(now, dt, det){
    if(s.layout==="cubic"&&s.rubic&&s.aspect!==1)s.aspect=1;
    if(s.layout!=="globe"&&G)globeDispose(); if(s.layout!=="universe"&&U)U=null;   // Rubic: a true cube, whatever the Cards aspect says (layers must map onto each other)
    if(s.count!==bN||s.layout!==bKey||(!!s.scatter)!==bScatter||(s.layout==="cubic"&&(bCubeDir!==((s.cubeDir==="up"||s.cubeDir==="down")?"h":"v")||cards.length!==cubicSpecOf(s.perFace,s.aspect,s.cardSize,s.cubeDir).count))) build();
    else if((s.aspect+"|"+(s.corner==null?0.1:s.corner))!==bTexKey) retexture();
    const bz=JSON.stringify(s.curve); if(bz!==lastBz){ easeFn=bez(s.curve); easeSlope=_slopeMax(easeFn); lastBz=bz; }
    // Seamless export: loopPeriod() measures the PRIMARY motion only, so every secondary continuous motion —
    // pan, the displacement wave, free orbit, the feed's swing — runs at its own unrelated rate and lands
    // mid-swing at the join. Snap each one to a whole number of cycles per loop, exactly as the ring's ramp
    // focus already does. Live playback keeps the rates the user set; only a deterministic render is snapped.
    const _LP=(det&&api&&api.loopPeriod)?(api.loopPeriod()||0):0, _TAU=Math.PI*2;
    const _qw=r=>{ if(!(_LP>0)||!r) return r; const a=Math.abs(r), cyc=a*_LP/_TAU;
      if(cyc<0.75) return 0;   // can't complete a cycle inside the loop: freeze it — a continuous rotation caught mid-cycle pops hard at the join, and no honest speed fixes that. loopPeriod() already stretched the loop to fit what fits
      return (r<0?-1:1)*Math.round(cyc)*_TAU/_LP; };   // nearest whole-cycle rate — ±33% worst case, usually within 12% after the loop stretch. The old max(1,…) floor here ran slow free orbits at 2-10x
    s._qw=_qw; s._dispW=_qw((s.dispSpeed||1)*1.6); s._waveW=_qw((s.waveSpeed||1)*1.2); s._roamW=_qw(PORTAL_ROAM_W);   // dispFor reads this, so the wave snaps with everything else
    let orx=(s.tilt.x||0)*D2R, ory=(s.tilt.y||0)*D2R, orz=(s.tilt.z||0)*D2R;
    if(s.layout==="physics"){ orx=ory=orz=0; } // physics is straight-on: no tilt/orbit
    if(s.layout==="cubic"&&s.cubeMode==="idle"&&s.microDrift){ orx+=Math.sin(behClock*_qw(0.31))*2.5*D2R; ory+=Math.sin(behClock*_qw(0.23)+1.3)*3.5*D2R; }   // micro drift: a slow sway so a still cube never reads as frozen (snapped to whole cycles in a deterministic render)
    if(s.layout==="feed"){ ory+=Math.sin(behClock*_qw(0.6))*(s.feedOrbit||0)*(Math.PI/2); }   // feed: horizontal swing orbit only (+/-90 deg each way)
    else if(s.freeOrbit){ const gt=behClock, B=0.6, XZ=0.3;   // per-axis continuous spin: each axis rotates freely at its own signed rate, so any combination tumbles / does full 360 flips
      orx+=gt*_qw((s.orbitX||0)*B*XZ); ory+=gt*_qw((s.orbitY||0)*B); orz+=gt*_qw((s.orbitZ||0)*B*XZ); }   // pitch/roll at 0.3x — end-over-end reads far faster than yaw at the same rate, so matched rates felt out of control
    if(s.layout==="universe"&&U&&U.edit>0.001){ const k=1-U.edit; orx*=k; ory*=k; orz*=k; }   // square to camera while a layer is being placed
    outer.rotation.set(orx,ory,orz);
    let _px=s.posX||0,_pz=0; if(s.panX||s.panZ){ const _pt=behClock*(s.layout==="portal"?s._dispW:_qw(s.panSpeed||1));   /* portal: X rides the displacement Speed with Y and Z, one tempo for the three */ _px+=(s.panX||0)*Math.sin(_pt); _pz=(s.panZ||0)*Math.sin(_pt); }  // pan: whole-component ping-pong along X (left/right) + Z (depth)
    outer.position.set(_px,s.posY||0,_pz); outer.scale.setScalar((s.viewScale||1)*(s.fitScale||1)*uNarrow());
    let rot=0;
    if(s.layout==="procedural"){ inner.rotation.set(0,0,0); s._bendV=0; }
    else if(s.behaviour==="continuous"){ if(!drag&&!paused){manualV*=0.94;manual+=manualV;}
      if(det) auto=(s.speed||0)*0.96*(s.pace||1)*(s.direction==="reverse"?-1:1)*behClock;   // exact integral → seamless
      else auto+=(s.speed||0)*0.96*(s.pace||1)*(s.direction==="reverse"?-1:1)*dt;
      rot=auto+manual;
      const ax=s.axis||(s.plane==="horizontal"?"y":"z"); inner.rotation.set(ax==="x"?rot:0, ax==="y"?rot:0, ax==="z"?rot:0); }
    else if(s.behaviour==="step"){ if(!drag&&!paused){manualV*=0.94;manual+=manualV;}
      const cell=2*Math.PI/Math.max(1,s.perRow||1)*(s.stepSize||1), hold=s.hold||1.2, trans=s.transition||0.5, period=hold+trans;
      const tB=behClock*(s.pace||1), nn=Math.floor(tB/period), loc=tB-nn*period, pp=loc<hold?0:clamp((loc-hold)/trans,0,1), dir=s.direction==="reverse"?-1:1;
      const dr=clamp(s.drift||0,0,1); rot=(nn+easeFn(pp)*(1-dr)+(loc/period)*dr)*cell*dir+manual;
      { const _e=0.02, _p1=Math.max(0,pp-_e), _p2=Math.min(1,pp+_e), _env=clamp(Math.min(pp,1-pp)*7,0,1);
        const _sl=clamp((easeFn(_p2)-easeFn(_p1))/Math.max(1e-4,_p2-_p1)*0.55,0,1.6)*_env, _sw=Math.pow(Math.sin(pp*Math.PI),1.4);
        s._bendV=clamp(0.55*_sw+0.45*_sl,0,1.15)*dir; }   // gentle swell blended over the eased velocity — the pure derivative spiked mid-move (the over-kick) and slaved the flex too literally to the curve; the sin^1.4 swell ramps in softly and slightly overrides the easing, peak capped   // step-bend follows the EASED velocity: the derivative of the easing curve at the current progress, so the flex ramps exactly as the move accelerates and brakes; the response envelope (_env) pins it to ZERO at the very start and end of the step — a fast-out curve is already at speed at t=0 and would otherwise snap the card in pre-bent rather than flexing in response to the move — an eased curve settles softly at both ends, an Expo whips where it is fastest. Still a pure function of the step phase: deterministic, seamless-loop safe
      const ax=s.axis||(s.plane==="horizontal"?"y":"z"); inner.rotation.set(ax==="x"?rot:0, ax==="y"?rot:0, ax==="z"?rot:0); }
    else if(s.behaviour==="cubic"){ if(!drag&&!paused){manualV*=0.94;manual+=manualV;} const mode=s.cubeMode||"spin", w=(s.speed||0)*0.96*(s.pace||1), dir=s.direction==="reverse"?-1:1; let ry=0, rx=0;
      if(mode==="spin"||mode==="tumble"){ if(det) auto=w*dir*behClock; else auto+=w*dir*dt; ry=auto; if(mode==="tumble") rx=auto*0.5; }
      else if(mode==="fastSpin"){ const turns=Math.max(1,Math.round(1+Math.abs(s.speed||0)*2.5)), D=2+turns*0.45, period=D+(s.hold||1), tB=behClock*(s.pace||1), loc=tB-Math.floor(tB/period)*period, pp=clamp(loc/D,0,1), dr=clamp(s.drift||0,0,1); ry=dir*((1-Math.pow(1-pp,6))*(1-dr)+(loc/period)*dr)*turns*2*Math.PI; }   // whole turns under a sextic ease-out (a long drawn-out coast) (fastest at launch, coasting to rest), then the hold; ends on a whole turn so the loop closes on the front face; drift blends in a steady turn so it never quite stops (same blend as the steps)   // tumble: the second axis at half the rate, so one loop is two turns of yaw and one of pitch
      else if(mode.indexOf("step")===0){ const hold=s.hold||1, trans=(s.transition||0.8)*0.4/Math.max(0.1,Math.abs(s.speed||0)), period=hold+trans, tB=behClock*(s.pace||1), nn=Math.floor(tB/period), loc=tB-nn*period, pp=loc<hold?0:clamp((loc-hold)/trans,0,1), dr=clamp(s.drift||0,0,1), q=(nn+easeFn(pp)*(1-dr)+(loc/period)*dr)*(Math.PI/2);
        if(mode==="stepRight") ry=-q; else if(mode==="stepLeft") ry=q; else if(mode==="stepUp") rx=q; else rx=-q; }   // eased quarter turns; Right/Up bring the next face round from that side; Speed scales the move (0.4 = the Transition as set), the hold stays put
      rot=ry+manual; inner.rotation.set(rx,rot,0); s._bendV=0;
      { const sp=cubicSpecOf(s.perFace,s.aspect,s.cardSize,s.cubeDir), v=(s.scrollSpeed||0)*2*(s.pace||1); s._cubeScrollV=(v>1e-6&&det)?(_qw(2*Math.PI*v/sp.belt.L)*sp.belt.L/(2*Math.PI)):v;
        if(s.rubic){ const R=rubicMoves(sp.n,s.rubicLayer||"all","rows",7).length*((s.hold||1)+Math.max(0.05,s.transition||0.8))/(s.pace||1), w0=2*Math.PI/R; s._rubicK=det?(_qw(w0)/w0||1):1; } else s._rubicK=1; } }   // rubic: one cycle = every layer turned four times; a deterministic render stretches the move clock so the cycle fits the loop   // the belt's own rate, snapped to whole loops of the belt in an export
    else { inner.rotation.set(0,0,0); s._bendV=0; }
    if(s.behaviour==="continuous")s._bendV=clamp((s.speed||0)*(s.pace||1),0,1.5)*(s.direction==="reverse"?-1:1);
    if(s.bendStatic)s._bendV=1;   /* static bend: hold the flex at full as a fixed visual, ignoring step swell and spin speed */   // continuous: a steady flex proportional to the spin speed — constant through the loop, so still seamless; the Bend slider scales it as in step mode
    if(cubeBody&&cubeBody.visible&&!(s.layout==="cubic"&&s.rubic))cubeBody.visible=false;   // a shared renderer (template previews) must not carry the Rubic body into the next layout
    if(s.layout==="procedural") placeProcedural(now); else if(s.layout==="ring") placeRing(now,rot,det); else if(s.layout==="slots") placeSlots(now); else if(s.layout==="stack") placeStack(now); else if(s.layout==="repeater") placeRepeater(now,det); else if(s.layout==="rotary") placeRotary(now); else if(s.layout==="globe") placeGlobe(now,dt,det); else if(s.layout==="physics") placePhysics(now,dt); else if(s.layout==="helix") placeHelix(now); else if(s.layout==="ribbon") placeRibbon(now); else if(s.layout==="cubic") placeCubic(now,det); else if(s.layout==="parallax") placeParallax(now); else if(s.layout==="slider") placeSlider(now); else if(s.layout==="feed") placeFeed(now); else if(s.layout==="fold") placeFold(now,det); else if(s.layout==="hero") placeHero(now,det); else if(s.layout==="universe") placeUniverse(now,dt,det); else if(s.layout==="portal") placePortal(now,det); else if(s.layout==="spool") placeSpool(now);
    for(let _pi2=0;_pi2<cards.length;_pi2++){ const _pcs=cards[_pi2].userData.cardScale; if(_pcs&&_pcs!==1){ cards[_pi2].scale.x*=_pcs; cards[_pi2].scale.y*=_pcs; } }   // per-image CARD scale (content-driven, e.g. contained cut-outs sized up) — post-place so every layout inherits it
    if(_pickI!=null&&cards[_pickI]){ const m=cards[_pickI]; m.material.opacity=Math.max(0.3,(m.material.opacity||1)*0.55); m.scale.multiplyScalar(1.03); m.renderOrder+=5000; }   // drop-target cue: dim + slight pop, applied after placement so it wins
    for(let i=0;i<cards.length;i++){ const fm=cards[i], bm=fm.userData.back;
      const fading=fm.material.opacity<0.999;
      if(fm.material.transparent!==fading){ fm.material.transparent=fading; fm.material.alphaToCoverage=!fading; fm.material.alphaTest=fading?0.01:0.5; fm.material.needsUpdate=true; } // fading → smooth alpha blend nearly to 0; static → opaque + AA cutout. The epsilon is not cosmetic: at alphaTest 0 a cut-out's fully transparent margin is no longer discarded, and since these cards still write depth it punched a card-shaped hole through everything behind it, showing the frame background mid in/out
      if(bm){ bm.material.opacity=fm.material.opacity; if(bm.material.transparent!==fading){ bm.material.transparent=fading; bm.material.alphaToCoverage=!fading; bm.material.alphaTest=fading?0.01:0.5; bm.material.needsUpdate=true; } bm.renderOrder=fm.renderOrder; bm.visible=fm.visible&&((s.layout!=="hero"&&s.layout!=="universe")||!!fm.userData.heroBack);   /* hero is single-sided: past edge-on the card culls and the arriving card takes over */ }
      if(fm.userData.live){ _liveTexUp(fm); if(bm)_liveTexUp(bm); } } // live (video) cards: re-upload the host's redrawn canvas only when its __rev stamp moved
    if(centerMesh){ centerMesh.scale.set(2*CAM_HALF_H*camera.aspect, 2*CAM_HALF_H, 1); } // billboard fills the frustum at z=0; host calls refreshCenter() to re-upload when its canvas changes
    if(splitCv&&!det)renderSplit(); else renderer.render(scene,camera);
    if(onRenderCb&&!det){ try{ onRenderCb(); }catch(_){} }
  }
  // depth split: cards behind the ring's centre render into a host 2D canvas (laid under page copy), cards in front stay on the WebGL canvas (laid over it), so copy sits inside the ring
  let splitCv=null; const _sC=new THREE.Vector3(), _sV=new THREE.Vector3();
  function renderSplit(){ scene.updateMatrixWorld(); camera.updateMatrixWorld(); _sC.setFromMatrixPosition(outer.matrixWorld).applyMatrix4(camera.matrixWorldInverse); const zc=_sC.z, vis=[];
    for(let i=0;i<cards.length;i++){ const fm=cards[i], bm=fm.userData.back; vis[i]=[fm.visible,bm?bm.visible:false]; _sV.setFromMatrixPosition(fm.matrixWorld).applyMatrix4(camera.matrixWorldInverse); fm.userData.front=_sV.z>zc; fm.visible=vis[i][0]&&!fm.userData.front; if(bm)bm.visible=vis[i][1]&&!fm.userData.front; }
    renderer.render(scene,camera); const src=renderer.domElement; if(splitCv.width!==src.width||splitCv.height!==src.height){ splitCv.width=src.width; splitCv.height=src.height; } const g=splitCv.getContext("2d"); g.clearRect(0,0,splitCv.width,splitCv.height); g.drawImage(src,0,0);
    for(let i=0;i<cards.length;i++){ const fm=cards[i], bm=fm.userData.back; fm.visible=vis[i][0]&&fm.userData.front; if(bm)bm.visible=vis[i][1]&&fm.userData.front; }
    renderer.render(scene,camera);
    for(let i=0;i<cards.length;i++){ const fm=cards[i], bm=fm.userData.back; fm.visible=vis[i][0]; if(bm)bm.visible=vis[i][1]; } }
  function resize(){ if(!mountEl)return; const w=mountEl.clientWidth,h=mountEl.clientHeight; if(w&&h){ renderer.setPixelRatio(Math.min(((typeof window!=="undefined"?window.devicePixelRatio:1)||1)*1.5,_prMax)); renderer.setSize(w,h); camera.aspect=w/h; camera.updateProjectionMatrix(); } }

  const api={
    mount(elOrCanvas){ mountEl=elOrCanvas; mountEl.appendChild(renderer.domElement);
      renderer.domElement.style.cssText="display:block;touch-action:none;cursor:grab;width:100%;height:100%;";
      renderer.domElement.addEventListener("pointerdown",e=>{ drag={lx:e.clientX, ly:e.clientY}; });
      window.addEventListener("pointermove",e=>{ if(!drag)return; const dx=e.clientX-drag.lx, dy=e.clientY-drag.ly; drag.lx=e.clientX; drag.ly=e.clientY;
        if(poseDrag){ if(onPoseCb) onPoseCb(dx,dy,"move",{shift:e.shiftKey, meta:e.metaKey||e.ctrlKey}); } // drag→tilt, shift→scale, cmd→move (host applies)
        else { const dd=Math.abs(dx)>=Math.abs(dy)?dx:dy; manual+=dd*0.01; manualV=dd*0.01; } });   /* dominant-axis drag: tilted layouts (z-90 stacks) travel vertically, so the spin follows whichever way the hand moves */                // default: transient horizontal spin
      window.addEventListener("pointerup",()=>{ if(drag&&poseDrag&&onPoseCb) onPoseCb(0,0,"end",{}); drag=null; });
      if(typeof ResizeObserver!=="undefined") new ResizeObserver(resize).observe(mountEl);
      resize(); build(); frame(); return api; },   // mount renders straight into the loop; the entrance fires only on replay()/restart()/export — never on first load
    // recompute state only; the frame loop rebuilds/retextures itself when count/layout/corner change,
    // so a live param edit (slider drag) updates in place without re-triggering the entrance.
    setDefinition(d){ definition=d; s=buildLive(definition,brand,format); return api; },
    setBrand(b){ brand={...brand,...b}; s=buildLive(definition,brand,format); return api; },
    setFormat(label){ format=label; s=buildLive(definition,brand,format); resize(); return api; },
    setContent(fn){ contentFn=fn; retexture(); return api; },
    setLive(fn){ liveFn=fn||null; retexture(); return api; },   // fn(ci)→bool marks video cards so the Core re-uploads them each frame
    refreshContent(){ _shareGen++; retexture(); return api; },
    portalAnchor(){ return s._portalA||null; },
    spoolClock(){ return s._spoolT||null; },   // spool: where the clock is in the cycle, so a host curve can draw its playhead   // portal: the anchor as last painted (0-1 across and down the frame), so a host pad can follow Roam
    setBackColor(css){ backColor=css||null; retexture(); return api; },       // solid back-face colour (null = mirror front)
    setBackContent(fn){ backContentFn=fn||null; retexture(); return api; },    // custom back-face content
    setGradient(cfg){ gradCfg={...gradCfg,...cfg}; _shareGen++; retexture(); return api; },   /* the shade is baked into the shared textures, so a change retires every entry */ // vertical shading {on,opacity} baked into the textures
    pickCard(cx,cy){ try{ const r=renderer.domElement.getBoundingClientRect(); if(!r.width||!r.height)return null;
      _pickRay=_pickRay||new THREE.Raycaster(); _pickV=_pickV||new THREE.Vector2();
      _pickV.set(((cx-r.left)/r.width)*2-1, -((cy-r.top)/r.height)*2+1); _pickRay.setFromCamera(_pickV,camera);
      if(s.layout==="globe")return gPick(_pickRay.ray);
      _pickObjs=_pickObjs||[]; _pickObjs.length=0; cards.forEach(m=>{ _pickObjs.push(m); if(m.userData.back)_pickObjs.push(m.userData.back); });   // test BOTH faces: a card showing its back (a turned-over fold half, a ring card seen from behind) is only its BackSide mesh to the ray, and the front mesh alone let taps pass straight through it
      const hits=_pickRay.intersectObjects(_pickObjs,false); hits.sort((a,b)=>(Math.abs(a.distance-b.distance)<1e-4)?((b.object.renderOrder||0)-(a.object.renderOrder||0)):(a.distance-b.distance));   // coplanar faces (a fold's stack) tie on distance — the one drawn last is the one seen, so it wins the pick
      for(const h of hits){ let m=h.object; if(!m.visible||m.material.opacity<=0.05)continue; let i=cards.indexOf(m); if(i<0){ i=cards.findIndex(c=>c.userData.back===m); m=cards[i]; } if(i<0||!m)continue;
        return { i, ci:(meta[i]&&meta[i].ci!=null)?meta[i].ci:i }; }
      return null; }catch(_){ return null; } },   // client coords → front-most visible card under the pointer (i = mesh slot, ci = content index)
    setCardPick(i){ _pickI=(i==null?null:i); return api; },   // highlight a card as the live drop target (null clears)
    getCardRect(i){ try{ if(s.layout==="globe")return gCardRect(i); const m=cards[i]; if(!m||!m.visible||m.material.opacity<=0.02)return null;
      const r=renderer.domElement.getBoundingClientRect(); if(!r.width||!r.height)return null;
      _pickV3=_pickV3||new THREE.Vector3(); m.updateMatrixWorld(true);
      let minX=1e9,minY=1e9,maxX=-1e9,maxY=-1e9;
      const g=m.geometry; if(g&&!g.boundingBox)g.computeBoundingBox(); const bb=g&&g.boundingBox, x0=bb?bb.min.x:-0.5, x1=bb?bb.max.x:0.5, y0=bb?bb.min.y:-0.5, y1=bb?bb.max.y:0.5;   // the card's own extent — a fold half is half a plane hinged on the origin, not the unit square
      const C=[[x0,y0],[x1,y0],[x1,y1],[x0,y1]];
      for(const c of C){ _pickV3.set(c[0],c[1],0).applyMatrix4(m.matrixWorld).project(camera); if(_pickV3.z>1)return null;
        const sx=r.left+(_pickV3.x*0.5+0.5)*r.width, sy=r.top+(-_pickV3.y*0.5+0.5)*r.height;
        if(sx<minX)minX=sx; if(sx>maxX)maxX=sx; if(sy<minY)minY=sy; if(sy>maxY)maxY=sy; }
      return { x:minX, y:minY, w:maxX-minX, h:maxY-minY }; }catch(_){ return null; } },   // screen-space AABB of a card's projected corners (client coords), for the selection box overlay
    setPoseDrag(on){ poseDrag=!!on; return api; },               // when on, canvas drag drives pose tilt (host applies it)
    onPoseChange(fn){ onPoseCb=fn; return api; },                // fn(dx, dy, "move"|"end") — pixel deltas while pose-dragging
    replay(t0){ startIn(t0); return api; },
    cancelOut(){ outActive=false; return api; },   // drop a played exit and return to the live loop, WITHOUT replaying the entrance — the host needs this when its entrance is switched off, or the component would stay invisible for ever                                   // entrance only
    restart(){ behStart=performance.now()/1000; behClock=0; U=null; startIn(); return api; }, // behaviour clock + entrance
    globeCount(){ return s._globeN||0; },
    setUniLayers(list){ uTargets=Array.isArray(list)?list:[]; return api; },   // universe: where each pinned layer sits on the rig ({id,slot,x,y,z,ph,hold})
    uniLayers(){ return (s.layout==="universe"&&U)?U.out:[]; },   // universe: each layer as last painted ({id,x,y,k,s,op,over,z}), for the host to draw
    setUniEdit(on){ uEdit=!!on; return api; },
    setUniShow(k){ uShow=(k==null||!isFinite(+k))?null:Math.round(+k); return api; },   // universe: the image the card holds while a layer is edited   // universe: hold the card square to camera while a layer is placed   // Globe: the real card count (Uniform rounds to whole rows)
    resetClock(){ behClock=0; repIdx=-1; auto=0; manual=0; manualV=0; U=null; if(G){ G.off=0; G.mOrigin=-clamp(s.globeEvery||3.6,2,8)+0.6; G.tr=null; G.heroCycle=-1; } return api; }, // behaviour clock + rotation accumulators → an export starts at a clean state-0 (seamless-loop start; also the repeater's first frame)
    loopPeriod(){ const P0=api._basePeriod(), TAU=2*Math.PI;
      // Every active secondary continuous motion must land on WHOLE cycles at the join or the loop pops.
      // The rates are no longer force-snapped up to a full cycle (that ran slow free orbits at 2-10x), so
      // instead the LOOP stretches: take whole multiples of the primary period until every secondary rate
      // sits within ~12% of a whole-cycle rate. Slowing the free orbit now lengthens the clip, as it should.
      const rates=[];
      if(s.freeOrbit&&s.layout!=="feed"){ const B=0.6,XZ=0.3; [(s.orbitX||0)*B*XZ,(s.orbitY||0)*B,(s.orbitZ||0)*B*XZ].forEach(w=>{ w=Math.abs(w); if(w>1e-4)rates.push(w); }); }
      if(s.layout==="feed"&&(s.feedOrbit||0)>0)rates.push(0.6);
      if(s.layout==="cubic"&&s.rubic){ const sp=cubicSpecOf(s.perFace,s.aspect,s.cardSize,s.cubeDir), R=rubicMoves(sp.n,s.rubicLayer||"all","rows",7).length*((s.hold||1)+Math.max(0.05,s.transition||0.8))/(s.pace||1); rates.push(2*Math.PI/R); }
      if(s.layout==="cubic"&&!s.rubic){ const sp=cubicSpecOf(s.perFace,s.aspect,s.cardSize,s.cubeDir), v=(s.scrollSpeed||0)*2*(s.pace||1); if(v>1e-6){ const rsv=Math.round(clamp(s.rowSpeed||0,0,1)*4)/4; for(let r=0;r<sp.n;r++)rates.push(2*Math.PI*v*(1+rsv*r)/sp.belt.L); } if(s.cubeMode==="idle"&&s.microDrift){ rates.push(0.31); rates.push(0.23); } }   // the belt loops once per L/v; the idle sway's two rates
      if(s.panX||s.panZ)rates.push(Math.abs(s.layout==="portal"?(s.dispSpeed||1)*1.6:(s.panSpeed||1)));
      if(s.layout==="portal"&&s.portalRoam)rates.push(PORTAL_ROAM_W);   // the roaming anchor must finish whole laps inside the loop (rotary's roam is built to fit already)   // the roaming anchor must finish whole laps inside the loop
      if(s.layout==="universe"&&(+s.uniFloat||0)>0&&uParams(true).still){ rates.push(0.37); rates.push(0.43); }   // Still: the float is the loop
      if(s.dispZ||s.dispY)rates.push(Math.abs((s.dispSpeed||1)*1.6));
      if(s.waveDepth)rates.push(Math.abs((s.waveSpeed||1)*1.2));
      if(!rates.length)return P0;
      const base=P0>0?P0:TAU/Math.min.apply(null,rates);   // static primary + live secondaries: one cycle of the slowest is the loop
      if(!(base>0))return 0;
      const fit=k=>{ let e=-1; for(const w of rates){ const cyc=w*base*k/TAU; if(cyc<0.75)continue; const er=Math.abs(Math.round(cyc)*TAU/(base*k)-w)/w; if(er>e)e=er; } return e; };   // score only the rates that would actually SNAP at this length — sub-cycle rates freeze regardless (mirrors _qw), and letting them poison the score kept the loop from ever stretching
      const CAP=Math.max(base, loopCap||45);
      let best=1,bestE=fit(1);
      for(let k=2;k<=8;k++){ if(base*k>CAP)break; const e=fit(k); if(e<0)continue; if(bestE<0||e<bestE-1e-9){ best=k; bestE=e; } if(bestE>=0&&bestE<=0.12)break; }
      return (bestE>=0&&bestE<=0.33)?base*best:base; },   // nothing snappable at any length → keep the base; those motions hold still in the loop
    _basePeriod(){ const pace=s.pace||1; // seconds for one seamless cycle of the current motion; 0 = static (any duration loops)
      if(s.layout==="cubic"){ const mode=s.cubeMode||"spin", w=Math.abs(s.speed||0)*0.96*pace; if(mode==="spin") return w<1e-6?0:(2*Math.PI)/w; if(mode==="tumble") return w<1e-6?0:2*(2*Math.PI)/w; if(mode==="fastSpin"){ const turns=Math.max(1,Math.round(1+Math.abs(s.speed||0)*2.5)); return (2+turns*0.45+(s.hold||1))/pace; } if(mode.indexOf("step")===0){ const per=(s.hold||1)+(s.transition||0.8)*0.4/Math.max(0.1,Math.abs(s.speed||0)); return 4*per/pace; } return 0; }   // spin: one turn; tumble: two turns (the pitch axis runs at half rate); steps: four quarter turns; idle: static, the belt or sway sets the loop
      if(s.layout==="globe")return gLoopFit(gParams()).P;   // a plain turn: once round; under a Transition: whole cycles until the turn closes too (gLoopFit)
      if(s.layout==="universe")return uPeriod(uParams(true),Math.max(1,Math.round(s.frames||1)))/pace;
      if(s.layout==="repeater"){ return Math.max(1,Math.round(s.frames||1))*Math.max(0.05,s.cutHold||0.4); }
      if(s.layout==="portal"){ const N=Math.max(1,Math.round(s.frames||1)); return N*portalTiming().P/pace; }
      if(s.layout==="spool"){ const sp=spoolSpec(); return (sp.L+(s.spoolOnce?SPOOL_REST:0))/pace; }   // run-up plus one pass of the bank; Once adds a rest on the last image   // one image per P; after N the first image is back at the same point in its life
      if(s.layout==="rotary"){ return rotaryPasses()*Math.max(1,Math.round(s.frames||1))/rotaryRate(); }   // N slots through the front and image 1 is back at the front (rotaryRate carries pace); Roam adds whole passes
      if(s.layout==="hero"){ const N=Math.max(1,Math.round(s.frames||1)), per=(s.continuous?0:(s.hold||1))+Math.max(0.05,s.transition||0.6); return (s.heroOnce?(N===1?Math.max(0.05,s.transition||0.6):Math.max(1,N-1)*per)+(s.hold||1):N*per)/pace; }   // Once: the moves plus a closing hold on the last image   // one step per image, back on image 1 after N
      if(s.layout==="fold"){ const N=Math.max(1,Math.round(s.frames||1)), per=(s.continuous?0:(s.hold||1))+Math.max(0.05,s.transition||0.6); return N*per/pace; }   // one step per image; after N steps the first image is face-on again (the panels may sit a turn on, which reads identically — which panel plays which role never shows)
      if(s.layout==="parallax"){ if(s.parallaxStep){ const N=Math.max(1,s.count||1), pSteps=Math.max(2,Math.round(N/Math.max(1,s.parStepSize||1))), per=(s.hold||1)+(s.transition||0.5); return pSteps*per/pace; } const rate=Math.abs(s.speed||0)*pace*0.4; return rate<1e-6?0:1/rate; }   // step: pSteps per wrap; continuous: shared phase cycles once per 1/rate
      if(s.layout==="helix"){ const cols=Math.max(1,s.cols||1), rows=Math.ceil((s.count||1)/cols);
        if(s.helixStep){ const per=(s.hold||1)+(s.transition||0.5); return rows*per/pace; }   // stepped: one row per period, whole strip = rows periods
        const span=Math.max(0.1,rows*(s.helixGap||1.1)), rate=Math.abs(s.speed||0)*5*pace; return rate<1e-6?0:span/rate; }   // continuous: one full strip scroll
      if(s.layout==="ribbon"){ const H=Math.max(0.2,s.ribRun||4), R=Math.max(0.1,s.ribRadius||0.9), total=2*H+2*Math.PI*R;
        if(s.ribStep){ const cols=Math.max(1,s.ribCols||2), rows=Math.ceil((s.count||1)/cols), per=(s.hold||1)+(s.transition||0.5); return Math.max(1,rows/Math.max(1,s.stepSize||1))*per/pace; }   // step: whole belt of pitches
        const rate=Math.abs(s.speed||0)*5*pace; return rate<1e-6?0:total/rate; }   // continuous: one belt loop
      if(s.layout==="feed"){ const HH=CAM_HALF_H, HW=HH*(camera.aspect||1), vertical=(s.feedAxis!=="horizontal"), gap=(s.gap||0), aspect=(s.aspect||1);
        const OVER=1.7, stripsVis=Math.max(1,Math.round(s.feedCols||4));
        const stripPitch=(vertical?2*HW:2*HH)/stripsVis, cardCross=Math.max(stripPitch*0.05,stripPitch-gap), cardAlong=vertical?cardCross/aspect:cardCross*aspect, alongPitch=cardAlong+gap;
        const alongFull=(vertical?2*HH:2*HW)*OVER, K=Math.max(1,Math.ceil(alongFull/Math.max(1e-4,alongPitch))+2), span=K*alongPitch;
        if(s.feedStep){ const per=(s.hold||1)+(s.transition||0.5); return K*per/pace; }
        const rate=Math.abs(s.speed||0)*5*pace; return rate<1e-6?0:span/rate; }   // stepped: K steps per cycle; continuous: one full strip
      if(s.layout==="slider"){ const N=Math.max(1,s.count||1), R=Math.max(1,Math.round(s.sliderRows||1)), perRow=Math.ceil(N/R);
        if(s.continuous){ const cardAlong=(s.sliderAxis==="vertical"?s.cardSize:s.cardSize*s.aspect), pitch=Math.max(0.01,cardAlong+(s.gap||0)), span=perRow*pitch, rate=Math.abs(s.speed||0)*5*pace; return rate<1e-6?0:span/rate; }   // continuous: one full row
        const per=(s.hold||1)+(s.transition||0.5); return Math.max(1,Math.round(perRow/Math.max(0.1,s.stepSize||1)))*per/pace; }   // stepped: one row's worth of card-steps
      if(s.layout==="procedural"){ const tpl=getAlignTemplate(s.alignId); const P=s.alignParams||{}; const sp=Math.max(0.05,Number(P.speed??1))*pace; return alignTemplateDuration(tpl,P)/sp; }
      if(s.layout==="physics"){ return 0; }   // a sim — never seamlessly loops
      // (period is at timeScale 1; the export divides by it)
      if(s.behaviour==="continuous"){ const sp=Math.abs(s.speed||0); return sp<1e-6?0:(2*Math.PI)/(sp*0.96*pace); }
      if(s.behaviour==="step"){ const per=(s.hold||1.2)+(s.transition||0.5), stepsRev=Math.max(1,Math.round((s.perRow||1)/Math.max(1,s.stepSize||1))); return stepsRev*per/pace; }
      if(s.behaviour==="cycle"){ const per=(s.continuous?0:(s.hold||1.8))+(s.transition||0.6), len=((definition.behaviour.order||[]).length)||1; return len*per/pace; }
      if(s.behaviour==="drop"){ const per=(s.continuous?0:(s.hold||1.0))+(s.transition||0.5), N=Math.max(1,s.stackCount||1); return N*per/pace; }
      return 0; },
    setTimeScale(k){ timeScale=(k>0?k:1); return api; },
    fitFor(label){ return fitFor(definition,label); },   // the fit factor this definition takes at a given format — hosts use it to keep overlay content proportional to the component across formats
    setLoopCap(sec){ loopCap=(sec>0?sec:null); return api; },   // Duration-driven ceiling for the seamless-loop stretch   // 1 = real time; the seamless-loop export sets P/duration so one cycle fits
    setPaused(on){ paused=!!on; return api; },
    setDepthSplit(cv){ splitCv=cv||null; return api; },   // cv = a 2D canvas for the back half (null = one pass); the host stacks it under its copy and the Core canvas over it
    onRender(fn){ onRenderCb=fn||null; return api; },   // fn runs after each live frame (never during a deterministic renderAt)
    setExportDriving(on){ exportDriving=!!on; return api; },   // stand the live loop down while renderAt drives the frames   // freeze/resume the behaviour clock (bento pause-then-export)
    renderAt(t){ return renderAt(t); },   // render one frame at exact clock time t (deterministic, for seamless export frame-stepping)
    renderMorph(fromDef, toDef, fromTime, toTime, progress, opts){
      const p = clamp(Number(progress) || 0, 0, 1);
      const stag = clamp(Number(opts?.stagger ?? 0.28), 0, 0.7);
      const arc = Number(opts?.arc ?? 0.75);
      const tplA = getAlignTemplate(fromDef?.layout?.templateId);
      const tplB = getAlignTemplate(toDef?.layout?.templateId);
      if (tplA && tplB) {
        const evalSide = (defObj, tpl, tSec) => {
          const P = {};
          for (const pr of tpl.params || []) { if (pr && pr.key) P[pr.key] = pr.def ?? 0; }
          if (defObj?.params) {
            for (const [k, obj] of Object.entries(defObj.params)) {
              if (obj && typeof obj === "object" && "value" in obj) P[k] = obj.value;
            }
          }
          const baseN = tpl.fixedN ? tpl.n : Math.max(1, Math.round(Number(P.count || tpl.n || 8)));
          const dur = Math.max(0.5, alignTemplateDuration(tpl, P));
          const speed = Math.max(0.05, Number(P.speed ?? 1));
          const ph = alignWrap((tSec * speed) / dur, 1);
          const asp = ASPECTS[defObj?.content?.aspect] || tpl.rawAspect || 1;
          const h = (tpl.cardH || 0.8) * Number(defObj?.params?.cardSize?.value || 1);
          const w = h * asp;
          const fA = camera.aspect || aspectRatio(format);
          const fov = tpl.fov || 32;
          const D = 1 / Math.tan((fov * Math.PI) / 360);
          const E = { p: ph, n: baseN, m: cards.length, asp: fA, w, h, D, vx: fA * 1.45, vy: 1.45, rnd: (idx, k) => alignHash(idx + 1, k + 7, 1), ez: alignEase[P.ease] || alignEase.inOutQuint, hold: Number(P.hold ?? 0.45) };
          if (tpl.fill) { const F = tpl.fill(P, E); if (F) Object.assign(E, F); }
          let camOffX = 0, camOffY = 0, camOffZ = 0, camScale = 1;
          if (tpl.camera) {
            try {
              const c0 = tpl.camera(P, E);
              if (c0 && Array.isArray(c0.target)) { camOffX = -(c0.target[0] || 0); camOffY = -(c0.target[1] || 0); camOffZ = -(c0.target[2] || 0); }
              if (c0 && Array.isArray(c0.eye)) { const ez = c0.eye[2]; camOffX -= (c0.eye[0] || 0) * 0.35; camOffY -= (c0.eye[1] || 0) * 0.35; if (Number.isFinite(ez) && ez > 0.25 && E.D > 0) camScale = clamp(E.D / ez, 0.4, 2.2); }
            } catch (_) {}
          }
          const K = CAM_HALF_H * 0.86 * camScale;
          return { tpl, P, E, asp, h, K, camOffX, camOffY, camOffZ };
        };
        const A = evalSide(fromDef, tplA, fromTime);
        const B = evalSide(toDef, tplB, toTime);
        const mA = new THREE.Matrix4(), pA = new THREE.Vector3(), qA = new THREE.Quaternion(), sA = new THREE.Vector3();
        const mB = new THREE.Matrix4(), pB = new THREE.Vector3(), qB = new THREE.Quaternion(), sB = new THREE.Vector3();
        for (let i = 0; i < cards.length; i++) {
          const m = cards[i];
          const delay = (i / Math.max(1, cards.length - 1)) * stag;
          const lp = clamp((p - delay) / Math.max(0.05, 1 - stag), 0, 1);
          const e = lp < 0.5 ? 16 * lp ** 5 : 1 - (-2 * lp + 2) ** 5 / 2;
          const LA = A.tpl.layout(i, A.P, A.E) || {};
          const LB = B.tpl.layout(i, B.P, B.E) || {};
          mA.fromArray(LA.m || alignMat4.model(LA.x || 0, LA.y || 0, LA.z || 0, LA.rx || 0, LA.ry || 0, LA.rz || 0, 1, 1));
          mB.fromArray(LB.m || alignMat4.model(LB.x || 0, LB.y || 0, LB.z || 0, LB.rx || 0, LB.ry || 0, LB.rz || 0, 1, 1));
          mA.decompose(pA, qA, sA);
          mB.decompose(pB, qB, sB);
          const ax = (pA.x + A.camOffX) * A.K, ay = (pA.y + A.camOffY) * A.K, az = (pA.z + A.camOffZ) * A.K;
          const bx = (pB.x + B.camOffX) * B.K, by = (pB.y + B.camOffY) * B.K, bz = (pB.z + B.camOffZ) * B.K;
          const arcLift = Math.sin(e * Math.PI) * arc;
          const px = ax + (bx - ax) * e;
          const py = ay + (by - ay) * e;
          const pz = az + (bz - az) * e + arcLift;
          if (!Number.isFinite(px) || !Number.isFinite(py) || !Number.isFinite(pz)) { m.visible = false; continue; }
          m.position.set(px, py, pz);
          m.quaternion.slerpQuaternions(qA, qB, e);
          const wA = (LA.w || ((LA.h || A.h) * (LA.aspect || A.asp))) * A.K * (Number.isFinite(LA.s) ? LA.s : 1) * (sA.x || 1);
          const hA = (LA.h || A.h) * A.K * (Number.isFinite(LA.s) ? LA.s : 1) * (sA.y || 1);
          const wB = (LB.w || ((LB.h || B.h) * (LB.aspect || B.asp))) * B.K * (Number.isFinite(LB.s) ? LB.s : 1) * (sB.x || 1);
          const hB = (LB.h || B.h) * B.K * (Number.isFinite(LB.s) ? LB.s : 1) * (sB.y || 1);
          m.scale.set(Math.max(0.001, wA + (wB - wA) * e), Math.max(0.001, hA + (hB - hA) * e), 1);
          const oA = clamp(Number.isFinite(LA.o) ? LA.o : 1, 0, 1);
          const oB = clamp(Number.isFinite(LB.o) ? LB.o : 1, 0, 1);
          const op = oA + (oB - oA) * e;
          m.visible = op > 0.01;
          m.material.opacity = op;
          const brA = clamp(Number.isFinite(LA.b) ? LA.b : 1, 0.15, 1.2);
          const brB = clamp(Number.isFinite(LB.b) ? LB.b : 1, 0.15, 1.2);
          const br = brA + (brB - brA) * e;
          if (m.material.color) m.material.color.setRGB(br, br, br);
          m.renderOrder = Math.round(((Number.isFinite(LA.zBias) ? LA.zBias : 0) * (1 - e) + (Number.isFinite(LB.zBias) ? LB.zBias : 0) * e) * 100);
        }
        renderer.render(scene, camera);
        return api;
      }
      // Fallback for non-procedural core templates: snapshot both & slerp
      const snap = (d, tSec) => {
        api.setDefinition(d);
        renderAt(tSec);
        return cards.map((m) => ({ pos: m.position.clone(), quat: m.quaternion.clone(), scl: m.scale.clone(), op: m.material.opacity, vis: m.visible }));
      };
      const snapA = snap(fromDef, fromTime);
      const snapB = snap(toDef, toTime);
      for (let i = 0; i < cards.length; i++) {
        const m = cards[i], a = snapA[i], b = snapB[i];
        if (!a || !b) continue;
        const delay = (i / Math.max(1, cards.length - 1)) * stag;
        const lp = clamp((p - delay) / Math.max(0.05, 1 - stag), 0, 1);
        const e = lp < 0.5 ? 16 * lp ** 5 : 1 - (-2 * lp + 2) ** 5 / 2;
        m.position.lerpVectors(a.pos, b.pos, e);
        m.position.z += Math.sin(e * Math.PI) * arc;
        m.quaternion.slerpQuaternions(a.quat, b.quat, e);
        m.scale.lerpVectors(a.scl, b.scl, e);
        m.material.opacity = a.op + (b.op - a.op) * e;
        m.visible = m.material.opacity > 0.01;
      }
      renderer.render(scene, camera);
      return api;
    },
    setIn(o){ if(o.type!==undefined)inTypeO=o.type; if(o.variant!==undefined)inVariantO=o.variant; return api; }, // override the definition's entrance
    setOut(o){ if(o.type)outType=o.type; if(o.variant!=null)outVariant=o.variant; if(o.dur!=null)outDur=o.dur; return api; },
    playOut(t0){ outStart=(t0!=null?t0:performance.now()/1000); outActive=true; return api; }   /* t0 = det clock base for exports (matches replay) */, // animate the component out (exit)
    resize, serialize(){ return JSON.parse(JSON.stringify(definition)); },
    get canvas(){ return renderer.domElement; },                       // for captureStream / export
    // set the draw-buffer resolution without touching on-screen size (updateStyle=false) — lets export render at a
    // fixed output resolution while the preview stays fit-to-stage. Call resize() afterwards to restore to display.
    setRenderSize(w,h){ renderer.setPixelRatio(1); renderer.setSize(w,h,false); camera.aspect=w/h; camera.updateProjectionMatrix(); return api; }, // exact-pixel buffer for export (no DPR multiply)
    // opaque export background (css colour) or null/undefined for transparent (the default). Used by export to bake a bg.
    setFadeColor(css){ try{ if(css)G_FADE.col.value.set(css); }catch(_){} return api; },
    setBackground(css){ if(css){ renderer.setClearColor(new THREE.Color(css),1); G_FADE.col.value.set(css); } else { renderer.setClearColor(0x000000,0); } return api; },
    // embedded layers: a host canvas drawn as a centre billboard so the orbiting cards occlude it. Pass null to remove. Re-uploaded every frame for live animation.
    setCenterPiece(canvas){ if(!canvas){ if(centerMesh){ scene.remove(centerMesh); centerMesh.geometry.dispose(); centerMesh.material.dispose(); if(centerTex)centerTex.dispose(); centerMesh=null; centerTex=null; } return api; }
      if(!centerMesh){ centerMesh=new THREE.Mesh(new THREE.PlaneGeometry(1,1), new THREE.MeshBasicMaterial({transparent:true,depthWrite:false,depthTest:true,side:THREE.DoubleSide,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,blendSrcAlpha:THREE.OneFactor,blendDstAlpha:THREE.OneMinusSrcAlphaFactor})); centerMesh.position.set(0,0,0); scene.add(centerMesh); } // translucent text must alpha-blend (premultiplied → cleanest edges); depthTest lets front cards occlude it
      if(!centerTex || centerTex.image!==canvas){ if(centerTex)centerTex.dispose(); centerTex=new THREE.CanvasTexture(canvas); centerTex.premultiplyAlpha=true; centerTex.minFilter=THREE.LinearFilter; centerTex.generateMipmaps=false; centerMesh.material.map=centerTex; centerMesh.material.needsUpdate=true; } return api; },
    refreshCenter(){ if(centerTex)centerTex.needsUpdate=true; return api; },
    get state(){ return s; },
    dispose(){ cancelAnimationFrame(raf); disposeCards(); geo.dispose(); renderer.dispose(); try{ renderer.forceContextLoss(); }catch(_){} if(renderer.domElement.parentNode) renderer.domElement.parentNode.removeChild(renderer.domElement); },   // forceContextLoss frees the actual WebGL context immediately — renderer.dispose() alone leaks it until GC, so many bento Cores would evict the main preview's context
  };
  return api;
}


export { MASTER, ASPECTS, FRAME_ASPECTS, aspectRatio, placeholderCanvas, createComponent };
