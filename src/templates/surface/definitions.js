// Auto-extracted definitions & template catalogs matching surface-motion.com
import { ALIGN_TEMPLATES } from "./alignShim";

const clone = (x) => JSON.parse(JSON.stringify(x));

const BRAND = { dark:"#1E1E1E", offwhite:"#FDFBEE", orange:"#FF5E00", blue:"#2565FF" };
// placeholder asset mattes are neutral greys, not brand colours, until real images fill them
const CARD_FILLS = ["#1b1b1d", "#8c8c93", "#f1f1f4"]; // near-black / mid grey / near-white — wide spread so cards read apart
const BG_MODES = { dark:"#0c0c0e", light:"#ffffff", grey:"#d2d2d2", blue:BRAND.blue };   /* grey = the System set's off-white grey: the dark theme's frame from 28 Sep 2026 (Peter) */ // dark canvas matches the near-black app bg
// the 8 Quint frame formats; cycling the frame size adjusts padding around the component (per-aspect bands)
const FRAME_ASPECTS = [["16:9",16/9],["9:16",9/16],["1:1",1],["4:3",4/3],["3:4",3/4],["4:5",4/5],["5:4",5/4],["2.35:1",2.35]];

// master easing curve, brand property, never carried by a component
const MASTER = { primary:[0.25,0,0,1], secondary:[0.34,1.56,0.64,1] };   // primary = the first-open default (and the easing panel's reset target)
// motion tone pad presets, [x,y] in the main Quint System-pad layout (top Fast / bottom Slow, left Dynamic / right Soft)
const TONE_PRESETS = { Core:[0.5,0.5], Soft:[0.75,0.55], Fast:[0.5,0.2], Slow:[0.5,0.8], Dynamic:[0.2,0.35] };
// six core matte aspects, as width/height
const ASPECTS = { "1:1":1, "4:6":2/3, "4:5":4/5, "9:16":9/16, "4:3":4/3, "16:9":16/9 };
const BINDINGS = { easing:"brand", timing:"component", tone:"brand" };

// ===== preset component definitions: the portable artifact the renderer interprets =====
const DEFS = {
  "carousel-3d":{
    id:"carousel-3d", name:"Carousel", kind:"motion-component", version:1,
    layout:{ type:"ring", plane:"horizontal", radius:4.5, perRow:8, rows:1, rowGap:1.6, rowOffset:0, ringGap:2, ringDirAlt:0, ringSpeedOffset:0, ringDensity:0, ringLayer:"stacked", facing:"outward", scatter:0 },
    pose:{ tilt:{x:12,y:0,z:0}, stagger:{radial:0,vertical:0} },
    behaviour:{ type:"continuous", motion:"orbit", axis:"y", direction:"forward", tone:"core" },
    timing:{ speed:0.35, hold:0.4, transition:1.5, loop:true },
    easing:{ source:"master" },
    animationIn:{ type:"Position", variant:1 },
    content:{ kind:"image", count:"auto", matte:true, aspect:"4:5" },
    params:{
      perRow:{ value:8, range:[3,40], step:1, default:8, scope:"structure", domain:"design" },
      radius:{ value:4.5, range:[0.4,10], step:0.05, default:4.5, scope:"structure", domain:"design" },
      cardSize:{ value:2.4, range:[0.2,8], step:0.01, default:2.4, scope:"structure", domain:"design" },
      corner:{ value:0.1, range:[0,1], step:0.01, default:0.1, scope:"user", domain:"design", label:"Corner" },
      speed:{ value:0.35, range:[0,3], step:0.01, default:0.35, scope:"user", domain:"motion", label:"Speed" },
      stepSize:{ value:4, range:[0.25,8], step:0.05, default:4, scope:"user", domain:"motion", label:"Step size" },
      cardBend:{ value:0, range:[0,2], step:0.01, default:0, scope:"user", domain:"motion", label:"Bend" },   // bend is opt-in, not a default look
      bendAxis:{ value:"v", range:["auto","v","h"], step:1, default:"v", scope:"user", domain:"motion", label:"Bend axis" },
      bendStatic:{ value:false, range:[false,true], step:1, default:false, scope:"user", domain:"motion", label:"Bend always" },
      drift:{ value:0.1, range:[0,1], step:0.01, default:0.1, scope:"user", domain:"motion", label:"Drift" }
    },
    bindings:clone(BINDINGS)
  },
  "orbital-ring":{
    id:"orbital-ring", name:"Ring", kind:"motion-component", version:1,
    layout:{ type:"ring", plane:"frontal", radius:2.35, perRow:8, rows:1, rowGap:1.6, rowOffset:0, ringGap:2, ringDirAlt:0, ringSpeedOffset:0, ringDensity:0, ringLayer:"concentric", ringDepth:0.05, facing:"upright", scatter:0 },
    pose:{ tilt:{x:0,y:0,z:0}, stagger:{radial:0,vertical:0} },
    behaviour:{ type:"continuous", motion:"orbit", axis:"z", direction:"forward", tone:"core" },
    timing:{ speed:0.25, hold:0.4, transition:1.5, loop:true },
    easing:{ source:"master" },
    animationIn:{ type:"Fade" },
    content:{ kind:"image", count:"auto", matte:true, aspect:"4:5" },
    params:{
      perRow:{ value:8, range:[3,40], step:1, default:8, scope:"structure", domain:"design" },
      radius:{ value:2.35, range:[0.4,10], step:0.05, default:2.35, scope:"structure", domain:"design" },
      cardSize:{ value:2.2, range:[0.2,8], step:0.01, default:2.2, scope:"structure", domain:"design" },
      corner:{ value:0.1, range:[0,1], step:0.01, default:0.1, scope:"user", domain:"design", label:"Corner" },
      speed:{ value:0.25, range:[0,3], step:0.01, default:0.25, scope:"user", domain:"motion", label:"Speed" },
      stepSize:{ value:4, range:[0.25,8], step:0.05, default:4, scope:"user", domain:"motion", label:"Step size" },
      cardBend:{ value:0, range:[0,2], step:0.01, default:0, scope:"user", domain:"motion", label:"Bend" },   // bend is opt-in, not a default look
      bendAxis:{ value:"v", range:["auto","v","h"], step:1, default:"v", scope:"user", domain:"motion", label:"Bend axis" },
      bendStatic:{ value:false, range:[false,true], step:1, default:false, scope:"user", domain:"motion", label:"Bend always" },
      drift:{ value:0.1, range:[0,1], step:0.01, default:0.1, scope:"user", domain:"motion", label:"Drift" }
    },
    bindings:clone(BINDINGS)
  },
  "cover-shuffle":{
    id:"cover-shuffle", name:"Card shuffle", kind:"motion-component", version:1,
    layout:{ type:"slots", axis:"horizontal", slots:[
      { name:"front",     pos:[0,0,1.2],     scale:1.0 },
      { name:"rearLeft",  pos:[-1.4,0,-0.6], scale:0.82 },
      { name:"rearRight", pos:[1.4,0,-0.6],  scale:0.82 }
    ]},
    pose:{ tilt:{x:0,y:0,z:0}, stagger:{radial:0,vertical:0} },
    behaviour:{ type:"cycle", order:["front","rearLeft","rearRight"], direction:"forward", tone:"core" },
    timing:{ hold:0.4, transition:1.5, loop:true },
    easing:{ source:"master" },
    animationIn:{ type:"Fade" },
    content:{ kind:"image", count:3, matte:true, aspect:"4:5" },
    params:{
      depth:{ value:0.6, range:[0.2,2], step:0.05, default:0.6, scope:"structure", domain:"design" },
      cardSize:{ value:2.6, range:[0.2,8], step:0.01, default:2.6, scope:"structure", domain:"design" },
      corner:{ value:0.1, range:[0,1], step:0.01, default:0.1, scope:"user", domain:"design", label:"Corner" },
      hold:{ value:0.4, range:[0.4,4], step:0.1, default:0.4, scope:"user", domain:"motion", label:"Hold" },
      transition:{ value:1.5, range:[0.1,3], step:0.05, default:1.5, scope:"user", domain:"motion", label:"Transition" },
      stepSize:{ value:1, range:[1,7], step:1, default:1, scope:"user", domain:"motion", label:"Step size" },   // positions swept per step — whole hops through the deck, not the carousel's fractional pitch (a 3-slot cycle made 0.25-8 meaningless)
      drift:{ value:0.1, range:[0,1], step:0.01, default:0.1, scope:"user", domain:"motion", label:"Drift" },
      slotStagger:{ value:0, range:[0,1], step:0.01, default:0, scope:"user", domain:"motion", label:"Stagger" }
    },
    bindings:clone(BINDINGS)
  },
  "card-drop":{
    id:"card-drop", name:"Card drop", kind:"motion-component", version:1,
    layout:{ type:"stack", count:5, gap:0.55, falloff:0 },
    pose:{ tilt:{x:0,y:0,z:0}, stagger:{radial:0,vertical:0} },
    behaviour:{ type:"drop", direction:"forward", tone:"core" },
    timing:{ hold:0.4, transition:1.5, loop:true },
    easing:{ source:"master" },
    animationIn:{ type:"Fade" },
    content:{ kind:"image", count:5, matte:true, aspect:"4:5" },
    params:{
      count:{ value:5, range:[3,20], step:1, default:5, scope:"structure", domain:"design", label:"Cards" },
      gap:{ value:0.55, range:[0.2,4], step:0.01, default:0.55, scope:"structure", domain:"design", label:"Z gap" },
      falloff:{ value:0, range:[0,0.2], step:0.005, default:0, scope:"structure", domain:"design", label:"Scale falloff" },
      cardSize:{ value:2.2, range:[0.2,8], step:0.01, default:2.2, scope:"structure", domain:"design" },
      corner:{ value:0.1, range:[0,1], step:0.01, default:0.1, scope:"user", domain:"design", label:"Corner" },
      drop:{ value:5.5, range:[2,9], step:0.05, default:5.5, scope:"user", domain:"motion", label:"Drop" },
      fall:{ value:2.2, range:[1,3.5], step:0.05, default:2.2, scope:"user", domain:"motion", label:"Fall" },
      dropTurn:{ value:0, range:[-360,360], step:1, default:0, scope:"user", domain:"motion", label:"Drop turn" },
      dropTumble:{ value:0, range:[0,360], step:1, default:0, scope:"user", domain:"motion", label:"Drop tumble" },
      hold:{ value:0.4, range:[0.4,4], step:0.1, default:0.4, scope:"user", domain:"motion", label:"Hold" },
      transition:{ value:1.5, range:[0.1,3], step:0.05, default:1.5, scope:"user", domain:"motion", label:"Transition" },
      stepSize:{ value:4, range:[0.25,8], step:0.05, default:4, scope:"user", domain:"motion", label:"Step size" },
      drift:{ value:0.1, range:[0,1], step:0.01, default:0.1, scope:"user", domain:"motion", label:"Drift" }
    },
    bindings:clone(BINDINGS)
  },
  "image-repeater":{
    id:"image-repeater", name:"Image repeater", kind:"motion-component", version:1,
    layout:{ type:"repeater", frames:1 },           // one frame; images are cut through over time (frames synced to the image count)
    pose:{ tilt:{x:0,y:0,z:0}, stagger:{radial:0,vertical:0} },
    behaviour:{ type:"cut", direction:"forward", tone:"core" },
    timing:{ hold:0.4, transition:0, loop:true },
    easing:{ source:"master" },
    animationIn:{ type:"Fade" },
    content:{ kind:"image", count:1, matte:true, aspect:"4:5" },
    params:{
      cardSize:{ value:5.5, range:[0.5,9], step:0.01, default:5.5, scope:"structure", domain:"design" },
      corner:{ value:0.1, range:[0,1], step:0.01, default:0.1, scope:"user", domain:"design", label:"Corner" },
      cutHold:{ value:0.4, range:[0.08,2], step:0.02, default:0.4, scope:"user", domain:"motion", label:"Cut every" },
      repScale:{ value:0, range:[0,2], step:1, default:0, scope:"user", domain:"motion", label:"Sequence scale" },
      repScaleAmt:{ value:0.4, range:[0.1,15], step:0.1, default:0.4, scope:"user", domain:"motion", label:"Scale amount" },
      repScaleStep:{ value:0, range:[0,1], step:1, default:0, scope:"user", domain:"motion", label:"Scale steps" },
      repSpinX:{ value:0, range:[-4,4], step:0.25, default:0, scope:"user", domain:"motion", label:"Rotate X" },
      repSpinY:{ value:0, range:[-4,4], step:0.25, default:0, scope:"user", domain:"motion", label:"Rotate Y" },
      repSpinZ:{ value:0, range:[-4,4], step:0.25, default:0, scope:"user", domain:"motion", label:"Rotate Z" },
      repSpinStep:{ value:0, range:[0,1], step:1, default:0, scope:"user", domain:"motion", label:"Rotation mode" },
      repSpinAngle:{ value:90, range:[15,180], step:15, default:90, scope:"user", domain:"motion", label:"Step angle" }
    },
    bindings:clone(BINDINGS)
  },
  "fold":{
    id:"fold", name:"Fold", kind:"motion-component", version:1,
    layout:{ type:"fold", frames:4, sides:2 },           // one card of hinged half-panels; frames = how many images it folds through before it is back on the first; sides 2 (default) or 3 (a third half waits behind the stack and comes round as the new side)
    pose:{ tilt:{x:0,y:0,z:0}, stagger:{radial:0,vertical:0} },
    behaviour:{ type:"fold", direction:"forward", tone:"core" },
    timing:{ hold:1, transition:0.9, loop:true },
    easing:{ source:"master" },
    animationIn:{ type:"Fade" },
    content:{ kind:"image", count:4, matte:true, aspect:"4:3" },
    params:{
      cardSize:{ value:4, range:[0.5,9], step:0.01, default:4, scope:"structure", domain:"design" },
      corner:{ value:0.12, range:[0,1], step:0.01, default:0.12, scope:"user", domain:"design", label:"Corner" },
      foldOverlap:{ value:0.5, range:[0,1], step:0.01, default:0.5, scope:"user", domain:"motion", label:"Overlap" },
      foldShade:{ value:0.35, range:[0,1], step:0.01, default:0.35, scope:"user", domain:"design", label:"Shade" },
      drift:{ value:0, range:[0,1], step:0.01, default:0, scope:"user", domain:"motion", label:"Drift" }
    },
    bindings:clone(BINDINGS)
  },
  "hero":{
    id:"hero", name:"Hero", kind:"motion-component", version:1,
    layout:{ type:"hero", frames:4 },           // one centred card handing off to the next image; frames = how many images before it is back on the first (1 = the same image every step)
    pose:{ tilt:{x:0,y:0,z:0}, stagger:{radial:0,vertical:0} },
    behaviour:{ type:"hero", direction:"forward", tone:"core" },
    timing:{ hold:1.2, transition:2, loop:true },
    easing:{ source:"master" },
    animationIn:{ type:"Fade" },
    content:{ kind:"image", count:4, matte:true, aspect:"4:5" },
    params:{
      cardSize:{ value:4, range:[0.5,9], step:0.01, default:4, scope:"structure", domain:"design" },
      corner:{ value:0.1, range:[0,1], step:0.01, default:0.1, scope:"user", domain:"design", label:"Corner" },
      heroStyle:{ value:"flip", default:"flip", scope:"user", domain:"motion", label:"Style" },
      heroRot:{ value:1, range:[0,1], step:1, default:1, scope:"user", domain:"motion", label:"Rotate" },
      heroAxes:{ value:"y", default:"y", scope:"user", domain:"motion", label:"Axis" },
      heroDir:{ value:"left", default:"left", scope:"user", domain:"motion", label:"Direction" },
      heroAngle:{ value:180, range:[30,360], step:5, default:180, scope:"user", domain:"motion", label:"Angle" },
      heroPivot:{ value:0, range:[0,1], step:0.01, default:0, scope:"user", domain:"motion", label:"Pivot" },
      heroPush:{ value:0, range:[0,1], step:1, default:0, scope:"user", domain:"motion", label:"Push" },
      heroPushDist:{ value:0.4, range:[0,2], step:0.05, default:0.4, scope:"user", domain:"motion", label:"Distance" },
      heroScale:{ value:0, range:[0,1], step:1, default:0, scope:"user", domain:"motion", label:"Scale" },
      heroScaleDir:{ value:"up", default:"up", scope:"user", domain:"motion", label:"Scale direction" },
      heroScaleAmt:{ value:0.3, range:[-1,1], step:0.01, default:0.3, scope:"user", domain:"motion", label:"Amount" },
      heroFade:{ value:0, range:[0,1], step:0.01, default:0, scope:"user", domain:"motion", label:"Fade" },
      heroOvershoot:{ value:0.3, range:[0,1], step:0.01, default:0.3, scope:"user", domain:"motion", label:"Overshoot" },
      heroOnce:{ value:0, range:[0,1], step:1, default:0, scope:"user", domain:"motion", label:"Play" },
      heroShade:{ value:0.3, range:[0,1], step:0.01, default:0.3, scope:"user", domain:"design", label:"Shade" },
      cardBend:{ value:0, range:[0,2], step:0.01, default:0, scope:"user", domain:"motion", label:"Bend" },
      heroBendMode:{ value:"h", default:"h", scope:"user", domain:"motion", label:"Bend shape" },
      heroBendX:{ value:0, range:[-0.5,0.5], step:0.01, default:0, scope:"user", domain:"motion", label:"Bend from X" },
      heroBendY:{ value:0, range:[-0.5,0.5], step:0.01, default:0, scope:"user", domain:"motion", label:"Bend from Y" }
    },
    bindings:clone(BINDINGS)
  },
  "portal":{
    id:"portal", name:"Portal", kind:"motion-component", version:1,
    layout:{ type:"portal", frames:4 },           // a perpetual nested zoom through the bank; frames follows the active image count (repeaterSync), like the repeater
    pose:{ tilt:{x:0,y:0,z:0}, stagger:{radial:0,vertical:0} },
    behaviour:{ type:"portal", direction:"forward", tone:"core" },
    timing:{ hold:1.2, transition:2, loop:true },
    easing:{ source:"master" },
    animationIn:{ type:"Fade" },
    content:{ kind:"image", count:4, matte:true, aspect:"16:9" },
    params:{
      cardSize:{ value:1, range:[0.5,9], step:0.01, default:1, scope:"structure", domain:"design" },
      corner:{ value:0, range:[0,1], step:0.01, default:0, scope:"user", domain:"design", label:"Corner" },
      portalSpeed:{ value:1, range:[0.25,5], step:0.01, default:1, scope:"user", domain:"motion", label:"Speed" },
      portalStagger:{ value:0.5, range:[0,1], step:0.01, default:0.5, scope:"user", domain:"motion", label:"Stagger" },
      portalX:{ value:0.5, range:[0,1], step:0.01, default:0.5, scope:"user", domain:"motion", label:"Position X" },
      portalY:{ value:0.5, range:[0,1], step:0.01, default:0.5, scope:"user", domain:"motion", label:"Position Y" },
      portalRoam:{ value:0, range:[0,1], step:1, default:0, scope:"user", domain:"motion", label:"Roam" }
    },
    bindings:clone(BINDINGS)
  },
  "spool":{
    id:"spool", name:"Spool", kind:"motion-component", version:1,
    layout:{ type:"spool", frames:4 },            // one frame hard-cutting through the bank; frames follows the active image count (repeaterSync), like the repeater
    pose:{ tilt:{x:0,y:0,z:0}, stagger:{radial:0,vertical:0} },
    behaviour:{ type:"spool", tone:"core" },
    timing:{ loop:true },
    easing:{ source:"master" },
    animationIn:{ type:"Fade" },
    content:{ kind:"image", count:4, matte:true, aspect:"16:9" },   // the card takes the frame's shape, as on Portal (spoolFollowFrame)
    params:{
      cardSize:{ value:1, range:[0.5,9], step:0.01, default:1, scope:"structure", domain:"design" },
      corner:{ value:0, range:[0,1], step:0.01, default:0, scope:"user", domain:"design", label:"Corner" },
      spoolIntro:{ value:10, range:[4,20], step:0.5, default:10, scope:"user", domain:"motion", label:"Intro speed" },
      spoolMain:{ value:1.75, range:[0.75,4], step:0.05, default:1.75, scope:"user", domain:"motion", label:"Main speed" },
      spoolRun:{ value:2.4, range:[0.3,6], step:0.1, default:2.4, scope:"user", domain:"motion", label:"Run-up" },
      spoolRamp:{ value:[0.85,1,0.95,0], default:[0.85,1,0.95,0], scope:"user", domain:"motion", label:"Ramp" },   // the run-up curve, (0,1) Intro to (1,0) Main, as two bezier handles
      spoolOnce:{ value:0, range:[0,1], step:1, default:0, scope:"user", domain:"motion", label:"Play" },
      spoolEnd:{ value:0, range:[0,1], step:1, default:0, scope:"user", domain:"motion", label:"End" },   // 0 plays the bank through after the run-up, 1 holds on the last image (Peter, 8 Nov 2026)
      spoolHoldS:{ value:2, range:[0.5,6], step:0.1, default:2, scope:"user", domain:"motion", label:"Hold" },   // seconds on the last image before a Loop spools again
      spoolZoom:{ value:0, range:[0,2], step:1, default:0, scope:"user", domain:"motion", label:"Scale drift" },   // 0 off, 1 up, 2 down, across one loop
      spoolZoomAmt:{ value:0.15, range:[0.02,0.6], step:0.01, default:0.15, scope:"user", domain:"motion", label:"Amount" }
    },
    bindings:clone(BINDINGS)
  },
  "universe":{
    id:"universe", name:"Solar", kind:"motion-component", version:1,
    layout:{ type:"universe", frames:4 },        // one two-sided image card turning on its own axis, with brand layers pinned round it (UNIVERSE_BRIEF); frames follows the active image count
    pose:{ tilt:{x:-4.5,y:0,z:0}, stagger:{radial:0,vertical:0} },   // a slight tilt so the turn has depth
    behaviour:{ type:"universe", tone:"core" },
    timing:{ loop:true },
    easing:{ source:"master" },
    animationIn:{ type:"Fade" },
    content:{ kind:"image", count:4, matte:true, aspect:"4:5" },
    params:{
      cardSize:{ value:4, range:[2,6], step:0.04, default:4, scope:"user", domain:"design", label:"Image size" },
      corner:{ value:0.1, range:[0,1], step:0.01, default:0.1, scope:"user", domain:"design", label:"Corner" },
      uniDir:{ value:"right", default:"right", scope:"user", domain:"motion", label:"Direction" },
      uniStep:{ value:1, range:[0,1], step:1, default:1, scope:"user", domain:"motion", label:"Motion" },
      uniSpeed:{ value:30, range:[5,100], step:1, default:30, scope:"user", domain:"motion", label:"Speed" },
      uniTrans:{ value:2, range:[0.6,4], step:0.1, default:2, scope:"user", domain:"motion", label:"Transition" },
      uniHold:{ value:1.8, range:[0.2,5], step:0.1, default:1.8, scope:"user", domain:"motion", label:"Hold" },
      uniDrift:{ value:25, range:[0,100], step:1, default:25, scope:"user", domain:"motion", label:"Drift" },
      uniFloat:{ value:25, range:[0,100], step:1, default:25, scope:"user", domain:"motion", label:"Float" },
      uniOverlap:{ value:40, range:[0,80], step:1, default:40, scope:"user", domain:"motion", label:"Overlap" },   // push: how early the next copy sets off before the cut
      uniFade:{ value:30, range:[0,100], step:1, default:30, scope:"user", domain:"design", label:"Depth fade" },
      cardBend:{ value:0, range:[0,2], step:0.01, default:0, scope:"user", domain:"motion", label:"Bend" },   // Hero's bend, as it is
      heroBendMode:{ value:"h", default:"h", scope:"user", domain:"motion", label:"Bend shape" },
      heroBendX:{ value:0, range:[-0.5,0.5], step:0.01, default:0, scope:"user", domain:"motion", label:"Bend from X" },
      heroBendY:{ value:0, range:[-0.5,0.5], step:0.01, default:0, scope:"user", domain:"motion", label:"Bend from Y" },
      uniCount:{ value:3, range:[0,20], step:1, default:3, scope:"user", domain:"design", label:"Elements" },
      uniDepth:{ value:50, range:[0,250], step:1, default:50, scope:"user", domain:"design", label:"Depth" },
      uniSpread:{ value:50, range:[0,100], step:1, default:50, scope:"user", domain:"design", label:"Spread X" },
      uniSpreadY:{ value:50, range:[0,100], step:1, default:50, scope:"user", domain:"design", label:"Spread Y" },
      uniElSize:{ value:100, range:[50,180], step:1, default:100, scope:"user", domain:"design", label:"Element size" },
      uniDist:{ value:"mixed", default:"mixed", scope:"user", domain:"design", label:"Distribute" },
      uniFace:{ value:"face", default:"face", scope:"user", domain:"design", label:"Layers" },
      uniHero:{ value:"show", default:"show", scope:"user", domain:"design", label:"Hero image" },
      uniSets:{ value:{}, scope:"user", domain:"design", label:"Image sets" },   // image k's own layers once edited ({k:[layers]}); an image without one shows the hero's set   // face: every layer square to the camera; turn: each turns with the card in true perspective
      uniKinds:{ value:{pill:1,text:1,shape:1,logo:1,image:0}, scope:"user", domain:"design", label:"Element types" },
      uniSeed:{ value:0, default:0, scope:"user", domain:"design", label:"Arrangement" },   // Generate deals the next one; 0 is the curated arrangement
      uniPillLook:{ value:"", default:"", scope:"user", domain:"design", label:"Pill style" },   // "" = a pill as it arrives in layouts
      uniShapeFill:{ value:"colour", default:"colour", scope:"user", domain:"design", label:"Shape style" },
      uniStyles:{ value:{}, scope:"user", domain:"design", label:"Element styles" },   // per kind, set by Apply to all: every layer of the kind wears it, new ones included
      uniLayers:{ value:[], scope:"user", domain:"design", label:"Layers" },   // [{id,slot,kind,pos,front,scale,o}] in the order they were added; o holds only what the user changed, in the layer system's own field names
      uniInit:{ value:0, default:0, scope:"structure", domain:"design" }
    },
    bindings:clone(BINDINGS)
  },
  "globe":{
    id:"globe", name:"Global", kind:"motion-component", version:1,
    layout:{ type:"globe", frames:10 },           // bank cards on a turning shape (GLOBE_BRIEF); frames follows the active image count
    pose:{ tilt:{x:0,y:0,z:0}, stagger:{radial:0,vertical:0} },
    behaviour:{ type:"globe", tone:"core" },
    timing:{ loop:true },
    easing:{ source:"master" },
    animationIn:{ type:"Fade" },
    content:{ kind:"image", count:10, matte:true, aspect:"1:1" },
    params:{
      corner:{ value:0.1, range:[0,1], step:0.01, default:0.1, scope:"user", domain:"design", label:"Corner" },
      globeShape:{ value:"globe", default:"globe", scope:"user", domain:"motion", label:"Shape" },
      globeWord:{ value:"S", default:"S", scope:"user", domain:"motion", label:"Characters" },
      globeArr:{ value:"scatter", default:"scatter", scope:"user", domain:"motion", label:"Arrangement" },
      globeCards:{ value:"random", default:"random", scope:"user", domain:"design", label:"Card shape" },
      globeSpeed:{ value:30, range:[0,100], step:1, default:30, scope:"user", domain:"motion", label:"Speed" },
      globeDir:{ value:"right", default:"right", scope:"user", domain:"motion", label:"Direction" },
      globeStep:{ value:0, range:[0,1], step:1, default:0, scope:"user", domain:"motion", label:"Turn" },
      globeStepSize:{ value:0, range:[0,360], step:15, default:0, scope:"user", domain:"motion", label:"Step size" },
      globeStepTime:{ value:1.1, range:[0.4,2.5], step:0.1, default:1.1, scope:"user", domain:"motion", label:"Step time" },
      globeStepHold:{ value:1.5, range:[0.1,5], step:0.1, default:1.5, scope:"user", domain:"motion", label:"Hold" },
      globeStepDrift:{ value:0, range:[0,60], step:1, default:0, scope:"user", domain:"motion", label:"Drift" },
      globeCount:{ value:48, range:[16,300], step:4, default:48, scope:"user", domain:"motion", label:"Cards" },
      globeRows:{ value:1, range:[1,6], step:1, default:1, scope:"user", domain:"motion", label:"Rows" },
      globeDepth:{ value:50, range:[0,100], step:1, default:50, scope:"user", domain:"motion", label:"Depth" },
      globeSize:{ value:100, range:[30,250], step:1, default:100, scope:"user", domain:"design", label:"Card size" },
      globeHeroSize:{ value:100, range:[50,200], step:1, default:100, scope:"user", domain:"design", label:"Hero size" },
      globeFade:{ value:40, range:[0,100], step:1, default:40, scope:"user", domain:"design", label:"Fade back" },
      globeFace:{ value:1, range:[0,1], step:1, default:1, scope:"user", domain:"motion", label:"Face camera" },
      globeMoment:{ value:"off", default:"off", scope:"user", domain:"motion", label:"Transition" },
      globeMorph:{ value:"off", default:"off", scope:"user", domain:"motion", label:"Morph" },
      globeEvery:{ value:3.6, range:[2,8], step:0.1, default:3.6, scope:"user", domain:"motion", label:"Morph every" },
      globeHold:{ value:2.4, range:[1.6,5], step:0.1, default:2.4, scope:"user", domain:"motion", label:"Hold" }
    },
    bindings:clone(BINDINGS)
  },
  "rotary":{
    id:"rotary", name:"Rotary", kind:"motion-component", version:1,
    layout:{ type:"rotary", frames:4 },           // a wheel of cards on one axis; frames follows the active image count (repeaterSync), like Portal
    pose:{ tilt:{x:0,y:0,z:0}, stagger:{radial:0,vertical:0} },
    behaviour:{ type:"rotary", direction:"down", tone:"core" },   // direction: up / down (a vertical wheel) or left / right (a horizontal one)
    timing:{ loop:true },
    easing:{ source:"master" },
    animationIn:{ type:"Fade" },
    content:{ kind:"image", count:4, matte:true, aspect:"16:9" },   // wide cards, as in the reference
    params:{
      cardSize:{ value:4, range:[0.5,9], step:0.01, default:4, scope:"structure", domain:"design" },
      corner:{ value:0.1, range:[0,1], step:0.01, default:0.1, scope:"user", domain:"design", label:"Corner" },
      rotarySpeed:{ value:1, range:[0.2,2], step:0.01, default:1, scope:"user", domain:"motion", label:"Speed" },
      rotaryStep:{ value:0, range:[0,1], step:1, default:0, scope:"user", domain:"motion", label:"Motion" },
      rotaryBack:{ value:1, range:[0,1], step:0.01, default:1, scope:"user", domain:"motion", label:"Scale behind" },
      rotaryArc:{ value:1, range:[0.2,1], step:0.01, default:1, scope:"user", domain:"motion", label:"Arc height" },
      rotaryFade:{ value:0, range:[0,1], step:0.01, default:0, scope:"user", domain:"motion", label:"Fade behind" },
      rotaryGap:{ value:14, range:[8,40], step:1, default:14, scope:"user", domain:"motion", label:"Gap" },
      rotaryX:{ value:0.5, range:[0,1], step:0.01, default:0.5, scope:"user", domain:"motion", label:"Position X" },
      rotaryY:{ value:0.5, range:[0,1], step:0.01, default:0.5, scope:"user", domain:"motion", label:"Position Y" },
      rotaryRoam:{ value:0, range:[0,1], step:1, default:0, scope:"user", domain:"motion", label:"Roam" }
    },
    bindings:clone(BINDINGS)
  },
  "cubic":{
    id:"cubic", name:"Cubic", kind:"motion-component", version:1,
    layout:{ type:"cubic", perFace:1, mode:"spin", scrollDir:"left", scatter:0, rubic:0, rubicAxis:"rows", rubicLayer:"all", faceImages:0 },   // perFace: 1, 4, 9 or 16 (square grids); mode: the whole cube's rotation; scrollDir: which way the faces conveyor
    pose:{ tilt:{x:22,y:-35,z:0}, stagger:{radial:0,vertical:0} },   // angled by default: front, right side and top all in view
    behaviour:{ type:"cubic", direction:"forward", tone:"core" },
    timing:{ hold:1, transition:0.8, speed:0.4, loop:true },
    easing:{ source:"master" },
    animationIn:{ type:"Fade" },
    content:{ kind:"image", count:6, matte:true, aspect:"1:1" },   // the Cards aspect is the front face: 1:1 = a cube, 9:16 = a column, 16:9 = a slab
    params:{
      cardSize:{ value:4.2, range:[1,8], step:0.01, default:4.2, scope:"structure", domain:"design" },   // the cube's height in world units (kept out of normalizeDefaults' size-1 rule, like the fold)
      corner:{ value:0.1, range:[0,1], step:0.01, default:0.1, scope:"user", domain:"design", label:"Corner" },
      cubeGap:{ value:0, range:[0,0.5], step:0.01, default:0, scope:"user", domain:"design", label:"Gap" },
      rowOffset:{ value:0, range:[0,1], step:0.01, default:0, scope:"user", domain:"design", label:"Row offset" },
      rowSpeed:{ value:0, range:[0,1], step:0.25, default:0, scope:"user", domain:"motion", label:"Row speed" },
      scrollSpeed:{ value:0, range:[0,1], step:0.005, default:0, scope:"user", domain:"motion", label:"Surface speed" },
      microDrift:{ value:0, range:[0,1], step:1, default:0, scope:"user", domain:"motion", label:"Micro drift" },
      drift:{ value:0, range:[0,1], step:0.01, default:0, scope:"user", domain:"motion", label:"Drift" }
    },
    bindings:clone(BINDINGS)
  },
  "physics":{
    id:"physics", name:"Space", kind:"motion-component", version:1,
    layout:{ type:"physics", count:8 },
    pose:{ tilt:{x:0,y:0,z:0}, stagger:{radial:0,vertical:0} },
    behaviour:{ type:"physics", direction:"forward", tone:"core" },
    timing:{ hold:1, transition:0.5, loop:true },
    easing:{ source:"master" },
    animationIn:{ type:"Fade" },
    content:{ kind:"image", count:8, matte:true, aspect:"1:1" },
    params:{
      count:{ value:8, range:[2,40], step:1, default:8, scope:"structure", domain:"design", label:"Cards" },
      cardSize:{ value:1, range:[0.2,2], step:0.005, default:1, scope:"structure", domain:"design" },   // normalizeDefaults already pins this to 1; declaring it keeps the value inside the range it ships with. Deliberately EXCLUDED from main's global raise to 8: fitScale cancels card size for the physics sim, so past ~2 the cards cannot fit the fixed bounds and the wall clamp fights the pair separation
      randScale:{ value:0.3, range:[0,1.5], step:0.01, default:0.3, scope:"structure", domain:"design", label:"Size variance" },
      corner:{ value:0.1, range:[0,1], step:0.01, default:0.1, scope:"user", domain:"design", label:"Corner" },
      physSpeed:{ value:4, range:[0,12], step:0.1, default:4, scope:"user", domain:"motion", label:"Speed" },
      gravity:{ value:0, range:[0,1], step:0.01, default:0, scope:"user", domain:"motion", label:"Gravity" },
      gravityDir:{ value:90, range:[0,360], step:1, default:90, scope:"user", domain:"motion", label:"Gravity direction" },
      physForce:{ value:0, range:[0,1], step:0.01, default:0, scope:"user", domain:"motion", label:"Force" },
      restitution:{ value:0.9, range:[0,1], step:0.02, default:0.9, scope:"user", domain:"motion", label:"Bounce" },
      physSpin:{ value:1, range:[0,1], step:1, default:1, scope:"user", domain:"motion", label:"Spin" }
    },
    bindings:clone(BINDINGS)
  },
  "elevator":{
    id:"elevator", name:"Elevator", kind:"motion-component", version:1,
    layout:{ type:"helix", count:40, cols:1, gap:1.9, width:1.05, twist:0, scatter:1 },
    pose:{ tilt:{x:45,y:0,z:0}, stagger:{radial:0,vertical:0} },   // looking down the shaft
    behaviour:{ type:"helix", direction:"forward", tone:"core" },
    timing:{ speed:0.5, hold:0.4, transition:1.5, loop:true },
    easing:{ source:"master" },
    animationIn:{ type:"Fade" },
    content:{ kind:"image", count:40, matte:true, aspect:"4:5" },
    params:{
      count:{ value:40, range:[4,60], step:1, default:40, scope:"structure", domain:"design", label:"Cards" },
      cardSize:{ value:1.98, range:[0.3,8], step:0.01, default:1.98, scope:"structure", domain:"design" },
      corner:{ value:0.06, range:[0,1], step:0.01, default:0.06, scope:"user", domain:"design", label:"Corner" },
      helixStep:{ value:0, range:[0,1], step:1, default:0, scope:"user", domain:"motion", label:"Mode" },
      helixStagger:{ value:0, range:[0,1], step:0.01, default:0, scope:"user", domain:"motion", label:"Stagger" },
      drift:{ value:0.1, range:[0,1], step:0.01, default:0.1, scope:"user", domain:"motion", label:"Drift" }
    },
    bindings:clone(BINDINGS)
  },
  "ribbon":{
    id:"ribbon", name:"Ribbon", kind:"motion-component", version:1,
    layout:{ type:"ribbon", count:16, cols:2, run:4, radius:0.9, gap:0.12, stagger:0.5, twist:0, scatter:1 },
    pose:{ tilt:{x:20,y:0,z:20}, stagger:{radial:0,vertical:0} },   // diagonal belt view
    behaviour:{ type:"ribbon", direction:"forward", tone:"core" },
    timing:{ speed:0.5, hold:0.4, transition:1.5, loop:true },
    easing:{ source:"master" },
    animationIn:{ type:"Fade" },
    content:{ kind:"image", count:16, matte:true, aspect:"4:5" },
    params:{
      count:{ value:16, range:[4,40], step:1, default:16, scope:"structure", domain:"design", label:"Cards" },
      cardSize:{ value:1.1, range:[0.3,8], step:0.01, default:1.1, scope:"structure", domain:"design" },
      corner:{ value:0, range:[0,1], step:0.01, default:0, scope:"user", domain:"design", label:"Corner" },
      ribStep:{ value:0, range:[0,1], step:1, default:0, scope:"user", domain:"motion", label:"Playback" },
      stepSize:{ value:1, range:[1,6], step:1, default:1, scope:"user", domain:"motion", label:"Step range" }
    },
    bindings:clone(BINDINGS)
  },
  "feed":{
    id:"feed", name:"Feed", kind:"motion-component", version:1,
    layout:{ type:"feed", axis:"vertical", gap:0, scatter:1 },
    pose:{ tilt:{x:0,y:0,z:0}, stagger:{radial:0,vertical:0} },
    behaviour:{ type:"feed", direction:"forward", tone:"core" },
    timing:{ speed:0.2, hold:0.4, transition:1.5, loop:true },
    easing:{ source:"master" },
    animationIn:{ type:"Fade" },
    content:{ kind:"image", count:24, matte:true, aspect:"4:5" },
    params:{
      feedCols:{ value:4, range:[1,10], step:1, default:4, scope:"structure", domain:"design", label:"Columns" },
      corner:{ value:0.0, range:[0,1], step:0.01, default:0.0, scope:"user", domain:"design", label:"Corner" },
      feedVar:{ value:0, range:[0,1], step:0.01, default:0, scope:"user", domain:"design", label:"Size variance" },
      feedOffset:{ value:0, range:[0,1], step:0.01, default:0, scope:"user", domain:"motion", label:"Offset" },
      feedSpeed:{ value:0, range:[0,1], step:0.01, default:0, scope:"user", domain:"motion", label:"Speed" },
      feedParallax:{ value:0, range:[0,1], step:0.01, default:0, scope:"user", domain:"motion", label:"Parallax" },
      feedStep:{ value:0, range:[0,1], step:1, default:0, scope:"user", domain:"motion", label:"Type" },
      feedStagger:{ value:0, range:[0,1], step:0.01, default:0, scope:"user", domain:"motion", label:"Stagger" },
      feedDrift:{ value:0, range:[0,1], step:0.01, default:0, scope:"user", domain:"motion", label:"Drift" },
      feedOrbit:{ value:0, range:[0,1], step:0.01, default:0, scope:"user", domain:"motion", label:"Orbit" }
    },
    bindings:clone(BINDINGS)
  },
  "parallax":{
    id:"parallax", name:"Parallax", kind:"motion-component", version:1,
    layout:{ type:"parallax", count:14, spreadX:9, spreadY:6, parallaxDepth:4, parallaxAxis:"horizontal", scatter:1 },
    pose:{ tilt:{x:0,y:0,z:0}, stagger:{radial:0,vertical:0} },
    behaviour:{ type:"parallax", direction:"forward", tone:"core" },
    timing:{ speed:0.4, hold:0.4, transition:1.5, loop:true },
    easing:{ source:"master" },
    animationIn:{ type:"Fade" },
    content:{ kind:"image", count:14, matte:true, aspect:"4:5" },
    params:{
      count:{ value:14, range:[4,40], step:1, default:14, scope:"structure", domain:"design", label:"Cards" },
      cardSize:{ value:1.2, range:[0.3,8], step:0.01, default:1.2, scope:"structure", domain:"design" },
      randScale:{ value:0.4, range:[0,1.5], step:0.01, default:0.4, scope:"user", domain:"design", label:"Size variance" },
      spin:{ value:0, range:[0,3], step:0.05, default:0, scope:"user", domain:"motion", label:"Spin Z" },
      spinX:{ value:0, range:[0,3], step:0.05, default:0, scope:"user", domain:"motion", label:"Spin X" },
      spinY:{ value:0, range:[0,3], step:0.05, default:0, scope:"user", domain:"motion", label:"Spin Y" },
      corner:{ value:0.06, range:[0,1], step:0.01, default:0.06, scope:"user", domain:"design", label:"Corner" },
      parallaxStep:{ value:0, range:[0,1], step:1, default:0, scope:"user", domain:"motion", label:"Mode" },
      parallaxStagger:{ value:0, range:[0,1], step:0.01, default:0, scope:"user", domain:"motion", label:"Stagger" },
      parStepSize:{ value:1, range:[1,6], step:1, default:1, scope:"user", domain:"motion", label:"Step size" },
      drift:{ value:0.1, range:[0,1], step:0.01, default:0.1, scope:"user", domain:"motion", label:"Drift" }
    },
    bindings:clone(BINDINGS)
  },
  "slider":{
    id:"slider", name:"Slider", kind:"motion-component", version:1,
    layout:{ type:"slider", axis:"horizontal", count:6, gap:0.5, rows:1, rowGap:0.3 },
    pose:{ tilt:{x:0,y:0,z:0}, stagger:{radial:0,vertical:0} },
    behaviour:{ type:"slider", direction:"forward", tone:"core" },
    timing:{ speed:0.35, hold:0.4, transition:1.5, loop:true },
    easing:{ source:"master" },
    animationIn:{ type:"Fade" },
    content:{ kind:"image", count:6, matte:true, aspect:"16:9" },
    params:{
      count:{ value:6, range:[3,20], step:1, default:6, scope:"structure", domain:"design", label:"Cards" },
      cardSize:{ value:1.0, range:[0.3,8], step:0.01, default:1.0, scope:"structure", domain:"design" },
      corner:{ value:0.06, range:[0,1], step:0.01, default:0.06, scope:"user", domain:"design", label:"Corner" },
      stepSize:{ value:1, range:[1,4], step:1, default:1, scope:"user", domain:"motion", label:"Step size" },
      sliderStagger:{ value:0, range:[0,1], step:0.01, default:0, scope:"user", domain:"motion", label:"Stagger" },
      sliderDepth:{ value:0.5, range:[0,4], step:0.05, default:0.5, scope:"user", domain:"motion", label:"Depth" },
      sliderSpinX:{ value:0, range:[0,360], step:1, default:0, scope:"user", domain:"motion", label:"Spin X" },
      sliderSpinY:{ value:0, range:[0,360], step:1, default:0, scope:"user", domain:"motion", label:"Spin Y" },
      sliderSpinZ:{ value:0, range:[0,360], step:1, default:0, scope:"user", domain:"motion", label:"Spin Z" },
      sliderAlt:{ value:0, range:[0,1], step:1, default:0, scope:"user", domain:"motion", label:"Alt rows" },
      drift:{ value:0.1, range:[0,1], step:0.01, default:0.1, scope:"user", domain:"motion", label:"Drift" }
    },
    bindings:clone(BINDINGS)
  }
};
const PRESETS = [["universe","Solar"],["globe","Global"],["spool","Spool"],["rotary","Rotary"],["portal","Portal"],["hero","Hero"],["cubic","Cubic"],["fold","Fold"],["carousel-3d","Carousel"],["orbital-ring","Ring"],["slider","Slider"],["cover-shuffle","Card shuffle"],["card-drop","Card drop"],["image-repeater","Image repeater"],["physics","Space"],["elevator","Elevator"],["ribbon","Ribbon"],["parallax","Parallax"],["feed","Feed"]];
// cover-shuffle slot layouts and cycle orders by axis (one preset, horizontal/vertical toggle)
const COVER_SLOTS = {
  horizontal:[ {name:"front",pos:[0,0,1.2],scale:1.0}, {name:"rearLeft",pos:[-1.4,0,-0.6],scale:0.82}, {name:"rearRight",pos:[1.4,0,-0.6],scale:0.82} ],
  vertical:[ {name:"front",pos:[0,0,1.2],scale:1.0}, {name:"rearTop",pos:[0,1.4,-0.6],scale:0.82}, {name:"rearBottom",pos:[0,-1.4,-0.6],scale:0.82} ],
};
const COVER_ORDER = { horizontal:["front","rearLeft","rearRight"], vertical:["front","rearTop","rearBottom"] };
// param keys whose live value lives in a definition field, mirrored into params on export
const PARAM_FIELD = { perRow:"layout.perRow", radius:"layout.radius", speed:"timing.speed", hold:"timing.hold", transition:"timing.transition", count:"layout.count", gap:"layout.gap", falloff:"layout.falloff" };
// per-card tilt, applied to each card in its own local frame (distinct from the formation pose tilt)
for(const id in DEFS){ const p=DEFS[id].params;
  p.cardTiltX={ value:0, range:[-180,180], step:1, default:0, scope:"user", domain:"design", label:"Card tilt X" };
  p.cardTiltY={ value:0, range:[-180,180], step:1, default:0, scope:"user", domain:"design", label:"Card tilt Y" };
  p.cardTiltZ={ value:0, range:[-180,180], step:1, default:0, scope:"user", domain:"design", label:"Card tilt Z" };
  p.cardStagger={ value:0, range:[0,1], step:1, default:0, scope:"user", domain:"design", label:"Tilt stagger" };
  p.cardStaggerStep={ value:5, range:[0,30], step:1, default:5, scope:"user", domain:"design", label:"Stagger step" };
  // master canvas transform for the whole component
  p.posX={ value:0, range:[-12,12], step:0.05, default:0, scope:"user", domain:"design", label:"Position X" };
  p.posY={ value:0, range:[-12,12], step:0.05, default:0, scope:"user", domain:"design", label:"Position Y" };
  p.viewScale={ value:1, range:[0.1,3], step:0.01, default:1, scope:"user", domain:"design", label:"Scale" };
  // displacement: per-layer oscillation in z (and y), phase-offset so layers wobble/scale in and out as a wave
  p.dispZ={ value:0, range:[0,1], step:0.01, default:0, scope:"user", domain:"motion", label:"Displace Z" };
  p.dispY={ value:0, range:[0,3], step:0.01, default:0, scope:"user", domain:"motion", label:"Displace Y" };
  p.dispSpeed={ value:1, range:[0.1,3], step:0.05, default:1, scope:"user", domain:"motion", label:"Speed" };
  p.dispOffset={ value:0.4, range:[0,2], step:0.02, default:0.4, scope:"user", domain:"motion", label:"Offset" };
  // wave: the card bank rides an undulating 3D surface — cards stay locked to the grid in plan, displace in Z and tilt to the slope
  p.waveDepth={ value:0, range:[0,1.5], step:0.01, default:0, scope:"user", domain:"motion", label:"Depth" };
  p.waveFreq={ value:1, range:[0.25,4], step:0.05, default:1, scope:"user", domain:"motion", label:"Frequency" };
  p.waveSpeed={ value:1, range:[0.1,3], step:0.05, default:1, scope:"user", domain:"motion", label:"Speed" };
  p.waveRadial={ value:0, range:[0,1], step:1, default:0, scope:"user", domain:"motion", label:"Style" };
  p.waveVert={ value:0, range:[0,1], step:1, default:0, scope:"user", domain:"motion", label:"Direction" };
  // free orbit: graceful gyroscopic tumble of the whole component (continuous yaw + gentle pitch/roll sway)
  p.freeOrbit={ value:0, range:[0,1], step:1, default:0, scope:"user", domain:"motion", label:"Free orbit" };
  p.orbitX={ value:0, range:[-3,3], step:0.05, default:0, scope:"user", domain:"motion", label:"Spin X" };   // per-axis free-orbit spin rate (signed); combine for full tumble / 360 flips on any axis
  p.orbitY={ value:1, range:[-3,3], step:0.05, default:1, scope:"user", domain:"motion", label:"Spin Y" };
  p.orbitZ={ value:0, range:[-3,3], step:0.05, default:0, scope:"user", domain:"motion", label:"Spin Z" };
  // pan: whole-component oscillation — X (left/right) + Z (depth back/forward), shared speed
  p.panX={ value:0, range:[0,6], step:0.05, default:0, scope:"user", domain:"motion", label:"Pan X" };
  p.panZ={ value:0, range:[0,6], step:0.05, default:0, scope:"user", domain:"motion", label:"Pan Z" };
  p.panSpeed={ value:1, range:[0.1,3], step:0.05, default:1, scope:"user", domain:"motion", label:"Pan speed" };
  // ring scale ramp: cards scale up near a focal angle as the ring rotates (the "zoom" ring)
  p.scaleRamp={ value:0, range:[0,2], step:0.01, default:0, scope:"user", domain:"design", label:"Scale ramp" };
  p.rampFocus={ value:90, range:[0,360], step:1, default:90, scope:"user", domain:"design", label:"Ramp focus" };
  p.rampCycle={ value:0, range:[0,1], step:0.01, default:0, scope:"user", domain:"motion", label:"Ramp cycle" };
  // continuous mode (cover-shuffle / card-drop): drop the hold so the cycle/drop runs perpetually rather than stepping
  p.continuous={ value:0, range:[0,1], step:1, default:0, scope:"user", domain:"motion", label:"Mode" };
}
// Elevator card-tilt defaults: cards lie flat (X -90) and angle (Z -45) so they read as stacked platforms in the shaft
if(DEFS.elevator){ DEFS.elevator.params.cardTiltX.value=-90; DEFS.elevator.params.cardTiltX.default=-90; DEFS.elevator.params.cardTiltZ.value=-45; DEFS.elevator.params.cardTiltZ.default=-45; }
// Slider: start a touch zoomed in — Scale (viewScale) 1.5 is the sweet spot on top of SLIDER_ZOOM
if(DEFS.slider){ DEFS.slider.params.viewScale.value=1.5; DEFS.slider.params.viewScale.default=1.5; }
const PRISTINE=clone(DEFS); // immutable snapshot of every preset's defaults (incl pose + universal params) — the true "reset" source


// Apply v95 normalized defaults
(function applyV95Defaults() {
  const setP = (d, k, v) => { if (d && d.params && d.params[k]) { d.params[k].value = v; d.params[k].default = v; } };
  const setL = (d, k, v) => { if (d && d.layout && (k in d.layout)) d.layout[k] = v; };
  const setC = (d, v) => { if (d && d.content && typeof d.content.count === "number") d.content.count = v; };
  [DEFS, PRISTINE].forEach((SET) => {
    for (const id in SET) {
      if (id !== "fold" && id !== "hero" && id !== "cubic" && id !== "rotary" && id !== "universe") {
        setP(SET[id], "cardSize", 1);
      }
    }
    ["carousel-3d", "orbital-ring"].forEach((id) => {
      if (SET[id]) { setL(SET[id], "perRow", 10); setP(SET[id], "perRow", 10); }
    });
    if (SET["card-drop"]) { setL(SET["card-drop"], "count", 10); setP(SET["card-drop"], "count", 10); setC(SET["card-drop"], 10); }
    if (SET["physics"]) { setL(SET["physics"], "count", 10); setP(SET["physics"], "count", 10); setC(SET["physics"], 10); setP(SET["physics"], "randScale", 0.65); }
  });
})();

  const VARIANTS={  // card size stays 1 across all variants (no cardSize overrides)
    "hero":[["Flip",{heroStyle:"flip",heroDir:"left",heroRot:1,heroAngle:180,heroPivot:0}],["Flip up",{heroStyle:"flip",heroDir:"up",heroAxes:"x",heroRot:1,heroAngle:180,heroPivot:0}],["Flip diagonal",{heroStyle:"flip",heroDir:"left up",heroAxes:"x y",heroRot:1,heroAngle:180,heroPivot:0}],["Turn",{heroStyle:"turn",heroDir:"left",heroRot:1,heroAngle:90,heroPivot:1}],["Push left, flip up",{heroStyle:"flip",heroDir:"left",heroAxes:"x",heroRot:1,heroAngle:180,heroPivot:0,heroPush:1,heroPushDist:0.4}],["Push up",{heroStyle:"push",heroDir:"up",heroRot:0,heroPush:1}],["Push + scale",{heroStyle:"push",heroDir:"up",heroRot:0,heroPush:1,heroScale:1,heroScaleAmt:-0.2}],["Push left",{heroStyle:"push",heroDir:"left",heroRot:0,heroPush:1}],["Scale up",{heroStyle:"scale",heroRot:0,heroScale:1,heroScaleAmt:0.3}],["Scale down",{heroStyle:"scale",heroRot:0,heroScale:1,heroScaleAmt:-0.3}],["Flip + scale",{heroStyle:"flip",heroDir:"left",heroRot:1,heroAngle:180,heroScale:1,heroScaleAmt:0.15}]],
    "carousel-3d":[["Classic",{}]],
    "orbital-ring":[["Classic",{cardSize:1.5}],["Dense",{perRow:14,cardSize:1.5}],["Sparse",{perRow:6,cardSize:1.5}]],
    "cover-shuffle":[["Classic",{}]],
    "card-drop":[["Classic",{}],["Tall",{count:9}],["Loose",{gap:1.1}]],
    "image-repeater":[["Classic",{}],["Fast cut",{cutHold:0.16}]],
    "cubic":[["Classic",{}],["Tumble",{mode:"tumble"}],["Conveyor",{scrollSpeed:0.35}],["Four up",{perFace:4,cubeGap:0.08}],["Rubic",{perFace:9,cubeGap:0.06,rubic:1,mode:"idle",microDrift:1}],["Still",{mode:"idle",microDrift:1}]],
    "physics":[["Zero-g",{}],["Gravity",{gravity:0.5}],["Crowd",{count:16}]],
    "elevator":[["Classic",{}],["Twist",{twist:90}],["Dense",{count:60,gap:1.4}]],
    "ribbon":[["Classic",{}],["Long run",{run:6}],["Tight",{gap:0.04}]],
    "parallax":[["Classic",{}],["Deep",{parallaxDepth:8}],["Vertical",{parallaxAxis:"vertical"}],["Calm",{count:8,parallaxDepth:3}]]
  };
  // templates served as JSON files (public/templates/<type>/<file>); fall back to generated variants
  const TPL_FILES={
    "universe":[["Solar 01","solar-01.json",1],["Solar 02","solar-02.json",1],["Solar 03","solar-03.json",1],["Solar 04","solar-04.json",1],["Solar 05","solar-05.json",1],["Solar 06","solar-06.json",1],["Solar 07","solar-07.json",1],["Solar 08","solar-08.json",1],["Solar 09","solar-09.json",1]],   // a third field marks a composition master (scripts/pack-templates.mjs): its images, words and pills come with it, and Generate steps through them
    "spool":[["Drop","spool-01.json"],["Wind-down","spool-02.json"],["Snap","spool-03.json"],["Once","spool-04.json"]],   // 01 the reference: fast, then a late sudden drop; 02 long and gradual; 03 a short run-up; 04 plays once and rests
    "globe":[["Orbit","globe-01.json"],["Gallery","globe-02.json"],["Stack","globe-03.json"],["Halo","globe-04.json"],["Word","globe-05.json"],["Remix","globe-06.json"]],   // the brief's six presets (GLOBE_BRIEF §8)
    "rotary":[["Rotary 01","rotary-01.json"],["Rotary 02","rotary-02.json"],["Rotary 03","rotary-03.json"],["Rotary 04","rotary-04.json"],["Rotary 05","rotary-05.json"],["Rotary 06","rotary-06.json"],["Rotary 07","rotary-07.json"],["Rotary 08","rotary-08.json"],["Rotary 09","rotary-09.json"],["Rotary 10","rotary-10.json"]],   // Peter's masters (8 Nov 2026), from 04-Component JSON Masters/Rotary
    "portal":[["Portal 01","portal-01.json"],["Portal 02","portal-02.json"],["Portal 03","portal-03.json"],["Portal 04","portal-04.json"],["Portal 05","portal-05.json"],["Portal 06","portal-06.json"],["Portal 07","portal-07.json"],["Portal 08","portal-08.json"],["Portal 09","portal-09.json"],["Portal 10","portal-10.json"],["Portal 11","portal-11.json"],["Portal 12","portal-12.json"]],   // 01-02 centre, 03-05 roam, 06-09 fast from corners and edges, 10-12 on the system easing
    "carousel-3d":[["Carousel 01","classic.json"],["Carousel 02","classic-tilt.json"],["Carousel 03","tight.json"],["Carousel 04","tight-tilt.json"],["Carousel 05","wide.json"],["Carousel 06","wide-tilt.json"],["Carousel 07","carousel-07.json"],["Carousel 08","carousel-08.json"],["Carousel 09","carousel-09.json"],["Carousel 10","carousel-10-use.json"],["Carousel 11","carousel-11.json"],["Carousel 12","carousel-10.json"],["Carousel 13","tri.json"],["Carousel 14","tri-tilt.json"],["Carousel 15","tri-orbit-01.json"],["Carousel 16","tri-orbit-02.json"],["Carousel 17","hinge-01.json"],["Carousel 18","hinge-02.json"],["Carousel 19","carousel-13.json"],["Carousel 20","carousel-14.json"],["Carousel 21","carousel-15.json"],["Carousel 22","helix-01.json"],["Carousel 23","helix-02.json"],["Carousel 24","carousel-16.json"]],   // numbered labels in the existing menu order (Hinge 03-08 retired pending rebuilt masters); files keep their descriptive names — the label is the position, the filename is not. 07-11 are the 2026-08-14 masters; "Carousel 10 use" took position 10 and the Carousel 11 master took position 11, pushing everything below down
    "cover-shuffle":[["Card shuffle 01","classic-03.json"],["Card shuffle 02","classic-05.json"],["Card shuffle 03","classic-07.json"],["Card shuffle 04","classic-03-vertical.json"],["Card shuffle 05","classic-05-vertical.json"],["Card shuffle 06","classic-07-vertical.json"],["Card shuffle 07","classic-drift.json"]],
    "elevator":[["Elevator 01","classic.json"],["Elevator 02","dense.json"],["Elevator 03","escalator.json"],["Elevator 04","lines.json"],["Elevator 05","stagger.json"],["Elevator 06","twist.json"],["Elevator 07","twist-dense.json"]],
    "orbital-ring":[["Ring 01","classic.json"],["Ring 02","dense.json"],["Ring 03","sparse.json"],["Ring 04","double-orbit.json"],["Ring 05","triple-orbit.json"],["Ring 06","triple-orbit-ramp.json"],["Ring 07","close-orbit-continuous.json"],["Ring 08","close-orbit-step.json"],["Ring 09","step-dense.json"],["Ring 10","step-loose.json"],["Ring 11","tilt-orbit.json"],["Ring 12","ramp-01.json"],["Ring 13","ramp-02.json"],["Ring 14","ramp-cycle-01.json"],["Ring 15","ramp-cycle-02.json"]],   // numbered labels in the existing menu order; files keep their descriptive names
    "card-drop":[["Card Drop 01","classic-drop.json"],["Card Drop 02","classic-drop-slow.json"],["Card Drop 03","classic-drop-super-slow.json"],["Card Drop 04","forward-angle-tumble.json"],["Card Drop 05","large-tilt.json"],["Card Drop 06","large-tilt-tumble.json"],["Card Drop 07","large-tilt-turn.json"],["Card Drop 08","reverse-tilt.json"],["Card Drop 09","reverse-tilt-tumble.json"],["Card Drop 10","card-drop-10.json"]],   // numbered labels in the masters-folder order; files keep their descriptive names
    "image-repeater":[["Repeater 01","classic.json"],["Repeater 02","repeater-01.json"],["Repeater 03","repeater-02.json"],["Repeater 04","step-01.json"],["Repeater 05","step-02.json"],["Repeater 06","tilt-01.json"],["Repeater 07","repeater-07.json"],["Repeater 08","repeater-08.json"],["Repeater 09","repeater-09.json"]],
    "physics":[["Space 01","gravity-01.json"],["Space 02","gravity-02.json"],["Space 03","gravity-03.json"],["Space 04","space-01.json"],["Space 05","space-02.json"],["Space 06","space-03.json"],["Space 07","space-07.json"],["Space 08","space-08.json"],["Space 09","space-09.json"],["Space 10","space-10.json"]],
    "ribbon":[["Ribbon 01","ribbon-01.json"],["Ribbon 02","ribbon-02.json"],["Ribbon 03","ribbon-03.json"],["Ribbon 04","ribbon-04.json"],["Ribbon 05","ribbon-05.json"],["Ribbon 06","ribbon-06.json"],["Ribbon 07","ribbon-07.json"],["Ribbon 08","ribbon-08.json"]],
    "slider":[["Slider 01","slider-01.json"],["Slider 02","slider-02.json"],["Slider 03","slider-03.json"],["Slider 04","slider-04.json"],["Slider 05","slider-05.json"],["Slider 06","slider-06.json"],["Slider 07","slider-07.json"],["Slider 08","slider-08.json"],["Slider 09","slider-09.json"],["Slider 10","slider-10.json"],["Slider 11","slider-11.json"],["Slider 12","slider-12.json"],["Slider 13","slider-13.json"],["Slider 14","slider-14.json"]],
    "parallax":[["Parallax 01","parallax-01.json"],["Parallax 02","parallax-02.json"],["Parallax 03","parallax-03.json"],["Parallax 04","parallax-04.json"],["Parallax 05","parallax-05.json"],["Parallax 06","parallax-06.json"],["Parallax 07","parallax-07.json"],["Parallax 08","parallax-08.json"]],
    "fold":[["Fold 01","fold-01.json"],["Fold 02","fold-02.json"],["Fold 03","fold-03.json"],["Fold 04","fold-04.json"],["Fold 05","fold-05.json"],["Fold 06","fold-06.json"],["Fold 07","fold-07.json"],["Fold 08","fold-08.json"],["Fold 09","fold-09.json"],["Fold 10","fold-10.json"]],
    "feed":[["Feed 01","feed-01.json"],["Feed 02","feed-02.json"],["Feed 03","feed-03.json"],["Feed 04","feed-04.json"],["Feed 05","feed-05.json"],["Feed 06","feed-06.json"],["Feed 07","feed-07.json"],["Feed 08","feed-08.json"],["Feed 09","feed-09.json"],["Feed 10","feed-10.json"],["Feed 11","feed-11.json"],["Feed 12","feed-12.json"],["Feed 13","feed-13.json"],["Feed 14","feed-14.json"],["Feed 15","feed-15.json"],["Feed 16","feed-16.json"],["Feed 17","feed-17.json"],["Feed 18","feed-18.json"],["Feed 19","feed-19.json"],["Feed 20","feed-20.json"],["Feed 21","feed-21.json"]]
  };

const FAMILY_META = {
  "universe": { description: "A card turns to reveal the next image.", isNew: true },
  "globe": { description: "Cards turn around a shape in space.", isNew: true },
  "spool": { description: "Fast image cuts follow a shaped curve.", isNew: true },
  "rotary": { description: "A wheel of cards turns on one axis." },
  "portal": { description: "A nested zoom moves through images." },
  "hero": { description: "One card transitions to the next." },
  "cubic": { description: "Cards wrap around the faces of a box." },
  "fold": { description: "A card folds to reveal the next image." },
  "carousel-3d": { description: "Cards orbit a horizontal ring." },
  "orbital-ring": { description: "Cards sit around a flat ring." },
  "slider": { description: "Cards slide through the frame." },
  "cover-shuffle": { description: "A fan of cards shifts side to side." },
  "card-drop": { description: "Cards drop through on a conveyor." },
  "image-repeater": { description: "One frame cuts through images." },
  "physics": { description: "Cards float and react to gravity." },
  "elevator": { description: "A column of cards rises through frame." },
  "ribbon": { description: "Cards loop along a conveyor." },
  "parallax": { description: "Layers drift at different depths." },
  "feed": { description: "A contact sheet scrolls and wraps." },
};

// Auto-register AlignCanvas procedural templates into DEFS, PRISTINE, PRESETS, VARIANTS, and FAMILY_META
for (const tpl of ALIGN_TEMPLATES) {
  const params = {
    cardSize: { value: 1, range: [0.3, 2.5], step: 0.02, default: 1, scope: "structure", domain: "design", label: "Card scale" },
    corner: { value: tpl.corner ?? 0.1, range: [0, 1], step: 0.01, default: tpl.corner ?? 0.1, scope: "user", domain: "design", label: "Corner" },
    count: { value: tpl.n, range: [3, 30], step: 1, default: tpl.n, scope: "structure", domain: "design", label: "Cards" },
    speed: { value: 1, range: [0.1, 3], step: 0.05, default: 1, scope: "user", domain: "motion", label: "Speed" },
    hold: { value: 0.45, range: [0, 0.85], step: 0.01, default: 0.45, scope: "user", domain: "motion", label: "Hold" },
    viewScale: { value: 1, range: [0.1, 3], step: 0.01, default: 1, scope: "user", domain: "design", label: "Scale" },
    posX: { value: 0, range: [-6, 6], step: 0.05, default: 0, scope: "user", domain: "design", label: "Position X" },
    posY: { value: 0, range: [-6, 6], step: 0.05, default: 0, scope: "user", domain: "design", label: "Position Y" },
    panX: { value: 0, range: [-4, 4], step: 0.05, default: 0, scope: "user", domain: "motion", label: "Pan X" },
    panZ: { value: 0, range: [-4, 4], step: 0.05, default: 0, scope: "user", domain: "motion", label: "Pan Z" },
    panSpeed: { value: 1, range: [0.1, 3], step: 0.05, default: 1, scope: "user", domain: "motion", label: "Pan speed" },
  };
  for (const p of tpl.params) {
    if (!p.key) continue;
    params[p.key] = {
      value: p.def ?? 0,
      default: p.def ?? 0,
      range: p.type === "range" ? [p.min ?? 0, p.max ?? 1] : undefined,
      step: p.step ?? 0.01,
      scope: "user",
      domain: "motion",
      label: p.label || p.key,
    };
  }
  const defObj = {
    id: tpl.id,
    name: tpl.name,
    kind: "motion-component",
    version: 1,
    layout: { type: "procedural", templateId: tpl.id, count: tpl.n },
    pose: { tilt: { x: 0, y: 0, z: 0 }, stagger: { radial: 0, vertical: 0 } },
    behaviour: { type: tpl.step ? "step" : "continuous", direction: "forward" },
    timing: { loop: true },
    easing: { source: "master", curve: [0.25, 0, 0, 1] },
    animationIn: { type: "Fade" },
    content: { kind: "image", count: tpl.n, matte: true, aspect: tpl.aspect || "4:5" },
    params,
  };
  DEFS[tpl.id] = defObj;
  PRISTINE[tpl.id] = clone(defObj);
  PRESETS.push([tpl.id, tpl.name]);
  VARIANTS[tpl.id] = [["Classic", {}]];
  FAMILY_META[tpl.id] = { description: tpl.description, isNew: true };
}

export {
  BRAND,
  CARD_FILLS,
  BG_MODES,
  FRAME_ASPECTS,
  MASTER,
  TONE_PRESETS,
  ASPECTS,
  BINDINGS,
  DEFS,
  PRISTINE,
  PRESETS,
  COVER_SLOTS,
  COVER_ORDER,
  PARAM_FIELD,
  VARIANTS,
  TPL_FILES,
  FAMILY_META,
  clone,
};
