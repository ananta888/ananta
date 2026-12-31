export const waypostCSS = `
#world-panel.expedition .actions .approach-grip{min-height:48px;color:#332113;background:#ffdc8c;border:2px solid #fff2bd;touch-action:manipulation}
#world-panel.expedition .approach-grip[hidden],
#world-panel.expedition .approach-grip:not([hidden]) ~ .use:disabled{display:none}
#world-panel.expedition:not([data-study]) .projection .tie{display:none}
#world-panel.expedition:not([data-study]) .projection .teaser{
  inset:auto auto 62px 50%;transform:translateX(-50%)!important;
  width:max-content;max-width:min(38vw,320px);background:#352415ed;color:#ffe9bb;
  border:1px solid #cfab69;text-align:center;border-radius:4px;padding:5px 10px;
  font:600 15px/1.2 Georgia,serif
}
#world-panel.expedition .fieldbook .interact{bottom:144px;right:12px;min-height:48px}
@media(max-width:740px){
 #world-panel.expedition:not([data-study]) .projection .teaser{
   inset:20% auto auto 50%;max-width:76vw;font-size:14px
 }
 #world-panel.expedition .fieldbook .interact{bottom:212px;font-size:14px}
}
#world-panel.expedition:is([data-study=W02],[data-study=W03]) .study-target::after{
  content:"Tippen oder ziehen";position:absolute;top:100%;left:50%;transform:translateX(-60%);
  font:600 12px/1.4 system-ui;white-space:nowrap;color:#fff4d1;background:#2e2119e8;
  border-radius:4px;padding:2px 6px;pointer-events:none
}
#world-panel.expedition .other-handle{
  position:absolute;transform:translate(-50%,12px);background:#143b3c;
  border:1px solid #f6cc83;border-radius:4px;padding:2px 6px;font-weight:bold;
  font-size:12px;pointer-events:none;color:#fcf1d0
}
#world-panel.expedition[data-study=W03] .study-target::after{content:attr(data-handle) " · ↕"}
#world-panel.expedition:has(.interact:not([hidden])) .study-entry{top:105px}
@container(max-width:739px) {
  #world-panel.expedition:not([data-study]) .projection .teaser{
    inset:23% auto auto 50%;font-size:13px;width:max-content;max-width:70%
  }
  #world-panel.expedition:has(.interact:not([hidden])) .study-entry{left:10px;top:118px}
  #world-panel.expedition .fieldbook .interact{bottom:141px;right:9px}
}
.jungle-stage.valley-on #world-panel.expedition .fieldbook .interact{bottom:211px}
@container(max-height:570px) and (max-width:739px){
  #world-panel.expedition:has(.interact:not([hidden])) .study-entry{top:auto;bottom:137px}
  #world-panel.expedition:not([data-study]) .projection .teaser{display:none}
  #world-panel.expedition .fieldbook .interact{right:9px;bottom:128px;max-width:46%}
}
`;
