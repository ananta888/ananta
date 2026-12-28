'use strict';
// The source list AND the separate, renewable per-track opt-in are checked on each poll.
// Audio never reaches console/logs. Only a bounded utterance crosses the desktop pipe.
const {setTimeout: delay} = require('node:timers/promises');
module.exports = function microphone(page, report, live, speaking) {
  let current, pending = false, chunks=[], voiced=0, silence=0, expires=0, next=0;
  let feedback='ready';
  function reset(){
    for(const c of chunks)c.fill(0);
    chunks=[]; voiced=silence=0;
  }
  function finish(state){
    reset(); pending=false; feedback=state;
    next=Date.now()+(state==='ready'?520:1450);
  }
  function sample(encoded){
    const bytes=Buffer.from(encoded,'base64');
    if(bytes.length!==3200)throw Error('invalid chunk');
    let energy=0;
    for(let i=0;i<3200;i+=2)energy+=bytes.readInt16LE(i)**2;
    const loud=energy/1600>260**2;
    if(loud){voiced++;silence=0;}else silence++;
    chunks.push(bytes);
    if(voiced<2 && chunks.length>5)chunks.shift().fill(0);
    if(voiced<2 && silence>=3)voiced=0;
    if(voiced>=2 && (silence>=6 || chunks.length>=100)){
      const pcm=Buffer.concat(chunks);
      reset();pending=true;expires=Date.now()+140000;feedback='think';
      report('meetMic',{token:current.token,pcm:pcm.toString('base64')});pcm.fill(0);
    }
  }
  async function cycle(){
    while(live()){
      try{
        const sources=await page.evaluate(()=>window.anantaMachine.voiceInputs?.()||[]);
        if(current&&!sources.some(s=>s.token===current.token && s.publicationId===current.publicationId)){
          if(pending)report('meetCancel',{token:current.token});
          const cancel=pending;
          current=null;finish('ready');
          await page.evaluate(stop=>{const m=window.anantaMachine;m.audio.close();if(stop)m.speech.close()},cancel);
        }
        if(!current && sources.length){current=sources[0];next=0;}
        if(!current){await delay(220);continue;}
        if(pending && Date.now()>expires)finish('fail');
        const capture=!pending&&!speaking()&&Date.now()>=next;
        const status=speaking()?'talk':capture?'listen':feedback;
        const result=await page.evaluate(async ([id,token,state,capture])=>{
          const m=window.anantaMachine,a=m.audio;
          const all=m.voiceInputs(),source=all.find(s=>s.token===token&&s.publicationId===id);
          if(!source)return [];
          for(const s of all)m.voiceFeedback(s.peerId,s.token,s===source?state:'busy');
          if(!capture){if(a.status().open)a.close();return [];}
          if(!a.status().open)await a.open(id,10);
          const batch=a.poll();
          if(batch.chunks.length)a.ack(batch.chunks.at(-1).sequence);
          if(batch.completed&&batch.chunks.length<5)a.close();
          return batch.chunks.map(c=>c.pcmBase64);
        },[current.publicationId,current.token,status,capture]);
        if(!capture)reset();
        for(const c of result)if(!pending)sample(c);
      }catch{
        reset();
        if(live())await page.evaluate(()=>window.anantaMachine.audio.close()).catch(()=>{});
        await delay(240);
      }
      await delay(120);
    }
    reset();
  }
  void cycle();
  return {
    accepts:token=>pending&&current?.token===token,
    complete:(token,state)=>{if(current?.token===token)finish(state);}
  };
};
