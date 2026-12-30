// Callouts and warnings in the Mac's own voice, recorded beforehand (Sources/Sound/Speech.swift).
const native = globalThis.__native;
let isPrepared = false;

globalThis.SpeechSynthesisUtterance = class {
  constructor(text) {
    this.text = text;
    this.rate = this.pitch = this.volume = 1;
  }
};

globalThis.speechSynthesis = {
  speak: ({ text, rate, pitch, volume }) => native.say(text, rate, pitch, volume),
  cancel: () => native.say('', 0, 0, 0),
  prepare(utterances) {
    if (isPrepared) return;
    isPrepared = true;
    for (const { text, rate, pitch, volume } of utterances) native.sayPrepare(text, rate, pitch, volume);
  }
};
