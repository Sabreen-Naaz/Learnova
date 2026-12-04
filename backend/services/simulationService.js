function getSimulationPresets() {
  return [
    {
      id: 'python-variables',
      title: 'Python Variable Parallel Universe',
      subject: 'Python Programming',
      topicId: 'top-py-variables',
      subtitle: 'Compare what happens when a variable stays constant or quoted vs when it updates dynamically.',
      controls: [
        { key: 'initialScore', label: 'Initial score', type: 'range', min: 0, max: 100, step: 5, default: 10 },
        { key: 'newScore', label: 'Updated score (World B)', type: 'range', min: 0, max: 100, step: 5, default: 25 },
        { key: 'useQuotes', label: 'Put quotes in print("score") (World A misconception)', type: 'boolean', default: false }
      ],
      reflectionQuestion: 'When score is reassigned from 10 to 25 without quotes, why does Python output 25 instead of 10 or 35?'
    },
    {
      id: 'math-distributive',
      title: 'Algebra Distributive Parallel Universe',
      subject: 'Mathematics',
      topicId: 'top-math-algebra',
      subtitle: 'Watch what happens if you forget to multiply the second term (World A) vs distributing across both terms (World B).',
      controls: [
        { key: 'a', label: 'Multiplier (a)', type: 'range', min: 2, max: 6, step: 1, default: 2 },
        { key: 'x', label: 'Variable value (x)', type: 'range', min: 1, max: 10, step: 1, default: 4 },
        { key: 'c', label: 'Constant inside (c)', type: 'range', min: 1, max: 9, step: 1, default: 3 }
      ],
      reflectionQuestion: 'Why does World A (a·x + c) stay smaller than World B (a·x + a·c) whenever a > 1?'
    },
    {
      id: 'physics-motion',
      title: 'Sky-Ship Motion Parallel Universe',
      subject: 'Physics',
      topicId: 'top-phys-motion',
      subtitle: 'Compare a steady glider (World A) against a boosted sky-ship (World B) across travel time.',
      controls: [
        { key: 'speedA', label: 'World A Speed (m/s)', type: 'range', min: 2, max: 30, step: 2, default: 10 },
        { key: 'speedB', label: 'World B Speed (m/s)', type: 'range', min: 2, max: 40, step: 2, default: 24 },
        { key: 'time', label: 'Travel Time (seconds)', type: 'range', min: 1, max: 12, step: 1, default: 5 }
      ],
      reflectionQuestion: 'If you double the speed while keeping time unchanged, how does the distance covered change?'
    },
    {
      id: 'chemistry-ph',
      title: 'Alchemist pH Parallel Universe',
      subject: 'Chemistry',
      topicId: 'top-chem-reactions',
      subtitle: 'Compare an acidic potion (World A) against adding alkaline crystal drops (World B) toward neutral pH 7.',
      controls: [
        { key: 'startPh', label: 'Starting Potion pH', type: 'range', min: 1, max: 6, step: 1, default: 2 },
        { key: 'baseDrops', label: 'Alkaline Drops Added (World B)', type: 'range', min: 0, max: 10, step: 1, default: 5 }
      ],
      reflectionQuestion: 'What happens to an acidic solution’s pH as you gradually neutralize it with a base?'
    }
  ];
}

function runSimulation(simId, params = {}) {
  switch (simId) {
    case 'python-variables': {
      const initialScore = Number(params.initialScore ?? 10);
      const newScore = Number(params.newScore ?? 25);
      const useQuotes = Boolean(params.useQuotes);

      const worldACode = useQuotes
        ? `score = ${initialScore}\nprint("score")`
        : `score = ${initialScore}\nprint(score)`;
      const worldAOutput = useQuotes ? 'score' : String(initialScore);

      const worldBCode = `score = ${initialScore}\nscore = ${newScore}\nprint(score)`;
      const worldBOutput = String(newScore);

      return {
        simId,
        worldA: {
          title: useQuotes ? 'World A — Quoted Name Trap' : 'World A — Score Stays Constant',
          code: worldACode,
          output: worldAOutput,
          visualState: { barPercent: useQuotes ? 15 : Math.min(100, initialScore), badge: useQuotes ? 'Literal Text' : `Stored: ${initialScore}` },
          explanation: useQuotes
            ? 'Quotes around "score" tell Python to ignore the variable box and literally print the word score.'
            : `Only one assignment happened, so score holds ${initialScore}.`
        },
        worldB: {
          title: 'World B — Variable Reassigned',
          code: worldBCode,
          output: worldBOutput,
          visualState: { barPercent: Math.min(100, newScore), badge: `Updated: ${newScore}` },
          explanation: `Line 2 replaces ${initialScore} with ${newScore} inside the score box, so print(score) displays ${newScore}.`
        },
        whatChanged: `World A outputs "${worldAOutput}" while World B outputs "${worldBOutput}". Reassigning updates the value inside the variable; removing quotes reads the box!`
      };
    }

    case 'math-distributive': {
      const a = Number(params.a ?? 2);
      const x = Number(params.x ?? 4);
      const c = Number(params.c ?? 3);

      const wrongVal = a * x + c;
      const rightVal = a * (x + c);
      const diff = rightVal - wrongVal;

      return {
        simId,
        worldA: {
          title: 'World A — Forgot to Distribute to Constant',
          code: `${a}(x + ${c}) -> ${a}x + ${c}\nWith x = ${x}: ${a}×${x} + ${c} = ${wrongVal}`,
          output: String(wrongVal),
          visualState: { barPercent: Math.min(100, wrongVal * 2), badge: `Missing ${diff}` },
          explanation: `Only x was multiplied by ${a}; the constant ${c} was left untouched.`
        },
        worldB: {
          title: 'World B — Full Distributive Law',
          code: `${a}(x + ${c}) = ${a}x + ${a * c}\nWith x = ${x}: ${a}×${x} + ${a * c} = ${rightVal}`,
          output: String(rightVal),
          visualState: { barPercent: Math.min(100, rightVal * 2), badge: 'Balanced!' },
          explanation: `Multiplying BOTH x and ${c} by ${a} gives ${a}x + ${a * c} = ${rightVal}.`
        },
        whatChanged: `Because ${c} wasn't multiplied by ${a} in World A, World A is off by (${a} - 1) × ${c} = ${diff}!`
      };
    }

    case 'physics-motion': {
      const speedA = Number(params.speedA ?? 10);
      const speedB = Number(params.speedB ?? 24);
      const time = Number(params.time ?? 5);

      const distA = speedA * time;
      const distB = speedB * time;

      return {
        simId,
        worldA: {
          title: 'World A — Steady Glider',
          code: `Speed = ${speedA} m/s, Time = ${time} s\nDistance = ${speedA} × ${time} = ${distA} m`,
          output: `${distA} meters`,
          visualState: { barPercent: Math.min(100, Math.round((distA / 480) * 100)), badge: `${distA} m` },
          explanation: `At ${speedA} m/s over ${time} s, the glider covers ${distA} meters.`
        },
        worldB: {
          title: 'World B — Boosted Sky-Ship',
          code: `Speed = ${speedB} m/s, Time = ${time} s\nDistance = ${speedB} × ${time} = ${distB} m`,
          output: `${distB} meters`,
          visualState: { barPercent: Math.min(100, Math.round((distB / 480) * 100)), badge: `${distB} m` },
          explanation: `At ${speedB} m/s over ${time} s, the ship covers ${distB} meters.`
        },
        whatChanged: `Over ${time} seconds, World B travels ${Math.abs(distB - distA)} meters ${distB >= distA ? 'farther' : 'shorter'} because Distance = Speed × Time scales linearly with speed.`
      };
    }

    case 'chemistry-ph': {
      const startPh = Number(params.startPh ?? 2);
      const baseDrops = Number(params.baseDrops ?? 5);
      const newPh = Math.min(12, +(startPh + baseDrops * 0.9).toFixed(1));
      const classify = (ph) => (ph < 6.5 ? 'Acidic' : ph <= 7.5 ? 'Neutral' : 'Basic / Alkaline');

      return {
        simId,
        worldA: {
          title: 'World A — Untreated Potion',
          code: `Initial pH = ${startPh}\nClassification: ${classify(startPh)}`,
          output: `pH ${startPh} (${classify(startPh)})`,
          visualState: { barPercent: Math.round((startPh / 14) * 100), badge: classify(startPh) },
          explanation: `With no alkaline drops added, the potion remains ${classify(startPh).toLowerCase()} at pH ${startPh}.`
        },
        worldB: {
          title: `World B — After ${baseDrops} Alkaline Drops`,
          code: `Starting pH ${startPh} + ${baseDrops} drops\nNew pH = ${newPh} (${classify(newPh)})`,
          output: `pH ${newPh} (${classify(newPh)})`,
          visualState: { barPercent: Math.round((newPh / 14) * 100), badge: classify(newPh) },
          explanation: `Adding ${baseDrops} alkaline drops raises pH from ${startPh} to ${newPh} (${classify(newPh)}).`
        },
        whatChanged: `The pH shifted by +${(newPh - startPh).toFixed(1)} units toward ${newPh >= 7 ? 'neutral/basic' : 'neutrality'}.`
      };
    }

    default:
      return null;
  }
}

module.exports = { getSimulationPresets, runSimulation };
