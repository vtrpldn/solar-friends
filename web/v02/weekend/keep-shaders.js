// Three deletes a compiled shader with the last material that uses it, and a new material of the
// same kind then compiles it again, which stops the game for up to 70 ms. A worked field is a new
// model each time, and it was the only thing painted its way: the game stalled at every bed.
// Counting ourselves as one more user keeps every shader. There are a few dozen in all.
export function keepShaders(renderer) {
  const kept = new WeakSet();
  return () => {
    for (const program of renderer.info.programs) if (!kept.has(program)) {
      kept.add(program);
      program.usedTimes++;
    }
  };
}
