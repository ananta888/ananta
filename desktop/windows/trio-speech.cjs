// Fixed 22.05 kHz mono PCM from local speech synthesis. The page enforces its own lease.
module.exports = async function play([id, raw]) {
  const src = window.anantaMachine.speech;
  const tick = () => new Promise(resolve => setTimeout(resolve, 14));
  src.close();
  if (!raw) return;
  const bytes = atob(raw), count = bytes.length/2;
  const lease = await src.open('speech:'+id,count);
  let at=0;
  while (src.status().generation === lease.generation) {
    const status=src.status();
    if (status.state==='completed') return;
    if (status.state!=='open') throw Error('meet_speech_stopped');
    while (at<count && Math.min(count,at+441)-status.playedSamples<=lease.queueSamples) {
      const next=Math.min(count,at+441);
      src.push(lease.generation,at,btoa(bytes.slice(at*2,next*2)));
      at=next;
    }
    await tick();
  }
};
