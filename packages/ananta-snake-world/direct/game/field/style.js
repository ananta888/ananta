import { css as base } from "../learn/style.js";
export const css =
  base +
  `
#world-panel .projection{position:absolute;inset:0;pointer-events:none;overflow:hidden}
#world-panel .projection .tie{position:absolute;inset:0;width:100%;height:100%;stroke:#fff4bb;stroke-dasharray:3 3;stroke-width:1.6;fill:none;filter:drop-shadow(0 1px 2px #002c34)}
#world-panel .projection :is(.teaser,.floating,.labels span){position:absolute;inset:0 auto auto 0;background:#082f37e8;border:1px solid #9af4e49e;box-shadow:0 6px 12px #06282d42;color:#fff7d9;border-radius:12px;line-height:1.28;text-align:center;padding:6px 10px}
#world-panel .projection .teaser{max-width:min(230px,72%);font:600 16px/1.26 Georgia,serif;border:1px solid #ffc96f;border-radius:5px 16px}
#world-panel .projection .teaser small{display:block;color:#ffdc91;font:650 11px/1.45 system-ui;text-transform:uppercase;letter-spacing:.11em}
#world-panel .projection .floating{width:min(304px,38%);font-size:14px;font-variant-numeric:tabular-nums;background:linear-gradient(145deg,#093638ed,#092832d9);border-radius:16px}
#world-panel .projection .floating b{font:600 17px/1.4 Georgia,serif}
#world-panel .projection .study-chart{display:block;width:100%;height:auto;margin:3px 0;pointer-events:auto;touch-action:none}
#world-panel .projection .labels span{padding:3px 6px;font-size:13px;font-weight:650;white-space:nowrap;border-color:currentColor}
#world-panel .projection .sun{color:#ffdc80!important}
#world-panel .projection .aqua{color:#81ffec!important}
#world-panel .fieldbook .study-mark{display:none}
#world-panel.expedition .fieldbook .interact{position:absolute;bottom:88px;right:18px;background:#ffe69c;color:#05353c;box-shadow:0 4px 16px #042c3d66;min-height:48px}
#world-panel.expedition[data-study]:not([data-study=book]) .study-card{inset:auto 50% 8px auto;width:min(860px,calc(100% - 16px));transform:translateX(50%);height:auto;max-height:34%;background:#092831e8}
#world-panel.expedition[data-study]:not([data-study=book]) .study-head{display:none}
#world-panel .fieldbook .top-tools{position:absolute;top:6px;left:8px;right:8px;display:flex;justify-content:center;gap:4px;z-index:2}
#world-panel .fieldbook .top-tools button{padding:4px 10px}
#world-panel .fieldbook .study-content{flex:1 1 auto;padding:7px 12px}
#world-panel .fieldbook .study-foot{padding:5px 10px}
#world-panel .study-content .study-choice{display:flex;flex-wrap:wrap;gap:5px;margin:6px 0}
#world-panel .study-content .study-choice button{text-align:center;flex:1 1 86px}
#world-panel .fieldbook .study-content .study-row{justify-content:flex-start;gap:5px}
#world-panel .fieldbook .study-content .study-kicker{display:inline-block;margin:0 6px 0 0}
#world-panel .fieldbook .study-content h3{display:inline;font-size:17px}
#world-panel .study-content .controls{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));align-items:center;gap:4px 10px}
#world-panel .study-content .controls label{line-height:1.1;margin:2px 0}
#world-panel .study-content .controls .study-row{grid-column:span 1}
#world-panel .fieldbook .study-info{font-size:12px;margin:3px 0;color:#ffdc91}
#world-panel.expedition[data-study][data-reading=true] .fieldbook .study-card{max-height:68%;height:68%}
#world-panel .fieldbook .study-read{display:none}
#world-panel[data-reading=true] .fieldbook .study-read{display:block}
#world-panel[data-reading=true] .projection .floating,#world-panel[data-reading=true] .projection .tie{display:none}
#world-panel[data-study=book] .projection{display:none}
#world-panel .fieldbook .study-card{z-index:1}
#world-panel .fieldbook .study-content .bubble{margin:0 0 4px}
#world-panel .fieldbook .study-content .study-note{margin-top:0}
@container(max-width:739px){
#world-panel .projection .floating{width:min(252px,84%);font-size:12px;padding:4px 6px}
#world-panel .projection .floating b{font-size:15px}
#world-panel .projection .floating .study-chart{height:74px}
#world-panel .projection .labels span{font-size:12px}
#world-panel.expedition .fieldbook .interact{bottom:152px;right:9px}
#world-panel.expedition .fieldbook .top-tools button,#world-panel.expedition .fieldbook .study-card button{padding:4px 7px;font-size:13px}
#world-panel .fieldbook .study-content{font-size:13px;padding:6px 9px}
#world-panel .fieldbook .study-content .study-choice button{flex-basis:68px}
#world-panel .fieldbook .study-content h3{font-size:16px}
}
@container(max-height:500px){
#world-panel .projection .floating{font-size:11px;width:210px}
#world-panel .projection .floating .study-chart{height:56px}
#world-panel.expedition[data-study]:not([data-study=book]) .study-card{max-height:36%}
}
`;
