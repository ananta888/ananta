import { band } from "./fit.js";

// Active near signs only. Leave the regular valley, the lesson controls and
// the machine's chat dialog intact. Neither hit testing nor input is disabled.
const active = "#world-panel.expedition[data-lens=play]:not([data-study]):has(> canvas[data-keys3d])";
const phone = active + ":not(.jungle-stage *)";
const { inset, row, gap } = band;
const next = inset + row + gap;
const cell = "calc((100% - " + (2 * inset + 2 * gap) + "px) / 3)";
export const readingCSS = `
${active} .fieldbook .projection .teaser{display:none}
@media (max-width:960px) and (min-height:500px){
  ${phone} .options{
    top:${inset}px;left:${inset}px;right:${inset}px;
    display:grid;grid-template-columns:repeat(3,minmax(0,1fr));
    grid-auto-rows:${row}px;gap:${gap}px
  }
  ${phone} .options button, ${phone} .fieldbook .study-entry,
  ${phone} .lake-toggle {
    box-sizing:border-box;min-width:0;padding:2px 3px;height:${row}px;
    line-height:1.12;font-size:13px;white-space:normal;overflow-wrap:anywhere
  }
  ${phone} .fieldbook .study-entry{
    inset:${next}px ${inset}px auto auto;width:${cell};font-size:12px
  }
  ${phone} .lake-journal{left:${inset}px;top:${next + row + gap}px;width:calc(54% - 8px)}
  ${phone} .lake-toggle{width:100%}
  ${phone} .trail{
    box-sizing:border-box;left:auto;top:${next + row + gap}px;right:${inset}px;
    width:calc(46% - 8px);height:${row}px;display:grid;align-content:center;
    padding:1px 5px;text-align:center
  }
  ${phone} .trail h2{font-size:13px;line-height:1.08;margin:0}
  ${phone} .trail :is(.zone,.progress){display:none}
  ${phone} .guide {
    inset:auto auto 200px 50%;transform:translateX(-50%);
    box-sizing:border-box;width:max-content;max-width:95%;
    text-align:center;padding:4px 10px
  }
}
`;
