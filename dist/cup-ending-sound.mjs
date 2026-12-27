export function endingFanfare(sound) {
  if (!sound.enabled) return;
  void sound.unlock();
  const context = sound.context;
  if (!context) return;
  const notes = [
    [0,294,.16], [.13,370,.16], [.27,494,.24], [.48,587,.45], [.48,370,.43], [.48,247,.39],
  ];
  const start = context.currentTime + .035;
  const output = context.createGain();
  output.gain.value = .64;
  output.connect(context.destination);
  const voices = notes.map(([offset,hz,length])=>{
    const note = context.createOscillator(), level = context.createGain(), at = start+offset;
    note.type = 'triangle';
    note.frequency.value = hz;
    level.gain.setValueAtTime(0,at);
    level.gain.linearRampToValueAtTime(.075,at+.025);
    level.gain.exponentialRampToValueAtTime(.001,at+length);
    note.connect(level).connect(output);
    note.start(at);
    note.stop(at+length+.02);
    return note;
  });
  const end = setTimeout(()=>output.disconnect(),1100);
  return () => {
    clearTimeout(end);
    output.disconnect();
    voices.forEach(voice=>voice.stop());
  };
}
