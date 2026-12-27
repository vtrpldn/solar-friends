// Keeps every compiled shader, and gets new ones ready before they are needed.
//
// Three deletes a compiled shader with the last material that uses it, and a new material of the
// same kind then compiles it again, which stops the game for up to 70 ms. A worked field is a new
// model each time, and it was the only thing painted its way: the game stalled at every bed.
// Counting ourselves as one more user keeps every shader. There are a few dozen in all.
//
// The driver compiles in the background, but the first use of a shader still asks it a question, and
// the answer waits for every picture queued before it. So all of them are asked together, once all
// are ready: that is one wait as the game opens, and not one at each shader's first use.
//
// Call the returned function after each picture. It says whether every shader so far is ready.
export function keepShaders(renderer) {
  const kept = new WeakSet(), waiting = [];
  return () => {
    for (const program of renderer.info.programs) if (!kept.has(program)) {
      kept.add(program);
      program.usedTimes++;
      waiting.push(program);
    }
    if (waiting.every(program => program.isReady())) for (const program of waiting.splice(0)) program.getUniforms();
    return !waiting.length;
  };
}
