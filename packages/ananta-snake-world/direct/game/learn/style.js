export const css = `
#world-panel.expedition .fieldbook{position:absolute;inset:0;pointer-events:none;z-index:5;container-type:size;font:500 14px/1.36 system-ui;color:#faf6e9;text-align:left}
#world-panel .fieldbook [hidden]{display:none!important}
#world-panel .fieldbook *{box-sizing:border-box}
#world-panel.expedition .fieldbook :is(button,input,select,a,summary,.study-card){pointer-events:auto}
#world-panel.expedition .fieldbook :is(button,select){min-height:44px;background:#1a4142;color:#fff4d8;border:1px solid #769e8a88;border-radius:11px;padding:7px 11px;font:650 14px/1.2 system-ui}
#world-panel.expedition .fieldbook button:hover{background:#356365}
#world-panel.expedition .fieldbook button:disabled{opacity:.52;cursor:default}
#world-panel.expedition .fieldbook :is(.primary,button[aria-pressed=true]){background:#f4c572;color:#142e2c;border-color:#fedc93}
#world-panel.expedition .fieldbook :focus-visible{outline:3px solid #fce39a;outline-offset:1px}
#world-panel.expedition .fieldbook .study-entry{position:absolute;left:20px;top:191px;border-color:#f6cb7990;background:#0a2e33ed;color:#ffe1a0;box-shadow:0 3px 14px #00212844}
#world-panel .study-card{position:absolute;right:9px;top:9px;bottom:9px;display:flex;flex-direction:column;width:min(368px,43%);background:linear-gradient(146deg,#143f40f7,#081e26fa 64%);border:1px solid #a7dbbf66;border-radius:20px;box-shadow:0 8px 30px #001c2188;overflow:hidden}
#world-panel .study-head,#world-panel .study-foot,#world-panel .study-row{display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap}
#world-panel .study-head{padding:10px 13px;border-bottom:1px solid #ffffff24;flex-wrap:nowrap}
#world-panel .study-head b{font:600 19px/1.18 Georgia,serif;color:#fff3cd}
#world-panel .study-head small,#world-panel .study-kicker{display:block;color:#86e1cc;font:700 11px/1.4 system-ui;letter-spacing:.1em;text-transform:uppercase}
#world-panel .study-content{padding:12px 15px;overflow:auto;overscroll-behavior:contain;touch-action:pan-y;flex:1;min-height:0;user-select:text;scrollbar-color:#4f8582 #072c30}
#world-panel .study-content :is(p,details){margin:7px 0 11px}
#world-panel .study-content h3{margin:8px 0 12px;color:#ffefcd;font:600 20px/1.2 Georgia,serif}
#world-panel .study-content small{font-size:12px;color:#bfdbd3}
#world-panel .study-foot{padding:8px 12px;border-top:1px solid #ffffff24}
#world-panel .study-content .study-ref{display:block;color:#acdede;padding:8px 0;text-decoration:underline}
#world-panel .study-content label{display:block;margin:4px 0}
#world-panel .study-content input[type=range]{width:100%;margin:0;height:32px;accent-color:#ffc067;display:block;touch-action:pan-y}
#world-panel .study-content output{color:#ffda8b;font-variant-numeric:tabular-nums}
#world-panel .study-choice{display:grid;gap:7px;margin:9px 0}
#world-panel .study-choice button{text-align:left}
#world-panel .study-note{padding:10px 12px;border-left:3px solid #fac476;background:#23505299;border-radius:3px 10px 10px 3px;margin:8px 0}
#world-panel .study-note strong{color:#ffda8b}
#world-panel .study-chart{display:block;width:100%;height:auto;max-height:105px;background:#081f27;border-radius:9px;touch-action:none;pointer-events:auto}
#world-panel .study-data{font-variant-numeric:tabular-nums;font-size:13px;margin:7px 0;color:#aff2e1}
#world-panel .study-mark{position:absolute;top:12px;left:12px;color:#fff5da;background:#0a252ae8;border-radius:11px;padding:8px 12px;max-width:48%}
#world-panel .study-target{position:absolute;border:2px solid #fff9b0;box-shadow:0 0 0 2px #103c3d88;transform:translate(-50%,-50%);width:32px;height:32px;border-radius:50%}
#world-panel.expedition[data-study] > :not(.fieldbook,canvas,style){visibility:hidden!important}
#world-panel.expedition[data-study] canvas{cursor:crosshair}
#world-panel.expedition:has(.lake-sheet:not([hidden])) .fieldbook,#world-panel.expedition:not([data-lens=play]) .fieldbook,#world-panel.expedition[data-rider=true] .fieldbook{display:none}
@container(max-width:780px){
#world-panel.expedition .fieldbook .study-entry{left:12px;top:204px;max-width:60%;min-height:44px;font-size:13px}
#world-panel .study-card{width:calc(100% - 12px);inset:auto 6px 6px;height:54%;border-radius:16px}
#world-panel .study-mark{max-width:90%;font-size:12px}
#world-panel .study-head{padding:6px 10px}
#world-panel .study-head b{font-size:17px}
#world-panel .study-content{padding:7px 11px}
#world-panel .study-foot{padding:5px 8px}
}
@container(max-height:520px) and (min-width:560px){
#world-panel .study-card{inset:4px 4px 4px auto;width:46%;height:auto}
#world-panel.expedition .fieldbook .study-entry{left:auto;top:55px;right:10px}
}
@container(max-height:520px) and (max-width:559px){
#world-panel.expedition .fieldbook .study-entry{top:48%;left:10px}
#world-panel .study-card{height:64%}
}
`;
