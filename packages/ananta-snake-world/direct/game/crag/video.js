// The Angular player owns decoding, voice and playback. Hide only its pixels
// while this particular panel is mounted. No MediaStream or room mutations.
const key = "ananta.valley.hideVideo.v1";
export function mountVideo(host, canvas, signal, storage = () => window.localStorage) {
  if (!host.matches(".jungle-stage")) return;
  const control = host.ownerDocument.createElement("span");
  control.className = "valley-video-switch";
  const button = host.ownerDocument.createElement("button");
  button.type = "button";
  button.setAttribute("aria-controls", "jungle-video");
  control.append(button);
  host.append(control);
  let hidden = false;
  try {
    hidden = storage().getItem(key) === "1";
  } catch {
    /* Per-opening preference only. */
  }
  function apply() {
    host.classList.toggle("valley-video-hidden", hidden);
    button.setAttribute("aria-pressed", String(hidden));
    button.setAttribute("aria-label", hidden ? "Schlangenvideo einblenden" : "Schlangenvideo ausblenden");
    button.textContent = hidden ? "Video +" : "Video −";
  }
  apply();
  button.addEventListener(
    "click",
    () => {
      hidden = !hidden;
      apply();
      try {
        storage().setItem(key, hidden ? "1" : "0");
      } catch {
        /* Storage may be disabled. */
      }
      canvas.focus({ preventScroll: true });
    },
    { signal },
  );
  signal.addEventListener(
    "abort",
    () => {
      control.remove();
      host.classList.remove("valley-video-hidden");
    },
    { once: true },
  );
}
export const videoStyle = `
.jungle-stage.valley-on.valley-video-hidden #jungle-video{visibility:hidden!important}
.jungle-stage.valley-on > .valley-video-switch{
  position:absolute; z-index:5; right:14px; top:86px;
}
.jungle-stage.valley-on > .valley-video-switch button{
  display:block; min-height:44px; min-width:64px; touch-action:manipulation;
  padding:0 8px; border:1px solid #eabb62; border-radius:12px;
  color:#fff1cd; background:#152e32f2; font:600 13px/1.1 system-ui;
}
@media (max-width:960px),(pointer:coarse){
 .jungle-stage.valley-on > .valley-video-switch{right:9px;top:204px}
 .jungle-stage.valley-on #jungle-video{top:251px}
}
@media(min-width:961px) and (pointer:fine){
 .jungle-stage.valley-on > .valley-video-switch{right:calc(min(23vw,300px) + 22px)}
}
`;
