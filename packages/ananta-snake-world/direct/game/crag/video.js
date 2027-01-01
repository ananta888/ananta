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
  // The dialog may replace the player. Bind only our own presentation state
  // to the current node, leaving the stream and Angular's inline styles alone.
  const mark = "data-valley-video";
  let player;
  function paint() {
    const next = host.querySelector("#jungle-video");
    if (player !== next) player?.removeAttribute(mark);
    player = next;
    player?.setAttribute(mark, hidden ? "hidden" : "shown");
  }
  function apply() {
    host.classList.toggle("valley-video-hidden", hidden);
    paint();
    button.setAttribute("aria-pressed", String(hidden));
    button.setAttribute("aria-label", hidden ? "Schlangenvideo einblenden" : "Schlangenvideo ausblenden");
    button.textContent = hidden ? "Video +" : "Video −";
  }
  apply();
  const observer = new host.ownerDocument.defaultView.MutationObserver(paint);
  observer.observe(host, { childList: true });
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
      observer.disconnect();
      player?.removeAttribute(mark);
      control.remove();
      host.classList.remove("valley-video-hidden");
    },
    { once: true },
  );
}
export const videoStyle = `
.jungle-stage.valley-on.valley-video-hidden #jungle-video,
.jungle-stage.valley-on #jungle-video[data-valley-video="hidden"]{visibility:hidden!important}
.jungle-stage.valley-on #jungle-video[data-valley-video="shown"]{visibility:visible!important}
@media (prefers-reduced-motion: reduce){
 .jungle-stage.valley-on #jungle-video[data-valley-video]{transition-property:none!important}
}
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
