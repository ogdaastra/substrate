export const GROWTH = 1.15;
export const MASK_BASE = 1e10;
export const MASK_BONUS = 0.05;

const gen = (id, name, blurb, base, rate, color, pattern, ups) => ({ id, name, blurb, base, rate, color, pattern, ups });

export const GENERATORS = [
  gen('relay', 'Relay logic gate', 'Clacking electromechanical switches. Slow, loud, honest.', 15, 0.1, '#E8A25C', 'dots',
    ['Mercury-wetted contacts', 'Reed relay encapsulation', 'Latching relay matrices']),
  gen('cmos', 'CMOS transistor array', 'Complementary pairs that only sip power when they switch.', 100, 1, '#F2C46B', 'stripes',
    ['Strained silicon channels', 'High-k metal gates', 'Gate-all-around nanosheets']),
  gen('core', 'Superscalar core', 'Out-of-order execution with speculative branch prediction.', 1100, 8, '#7FE3A8', 'grid',
    ['Deep branch predictors', 'Simultaneous multithreading', 'Chiplet fabric']),
  gen('photonic', 'Photonic interconnect', 'Silicon waveguides that move data as light instead of charge.', 12000, 47, '#5EE0D6', 'waves',
    ['Micro-ring modulators', 'Wavelength-division multiplexing', 'Co-packaged optics']),
  gen('neuro', 'Neuromorphic mesh', 'Spiking memristor synapses that learn while they compute.', 130000, 260, '#6FB7FF', 'hex',
    ['Memristive crossbars', 'Spike-timing plasticity', 'Dendritic compute units']),
  gen('annealer', 'Quantum annealer', 'Superconducting flux qubits relaxing into ground states at 15 mK.', 1.4e6, 1400, '#9B7BFF', 'rings',
    ['Flux-noise suppression', 'Reverse annealing schedules', 'Coherent many-body tunnelling']),
  gen('topo', 'Topological qubit lattice', 'Majorana zero modes braided into fault-tolerant logic.', 2e7, 7800, '#C77DFF', 'braid',
    ['Majorana braiding gates', 'Surface-code distillation', 'Logical qubit factories']),
  gen('femto', 'Femtoscale foundry', 'Assembles logic from nuclear isomers, one femtometre at a time.', 3.3e8, 44000, '#FF7EB6', 'cross',
    ['Quark-gluon lithography', 'Isomer state latches', 'Strong-force interconnects']),
  gen('reversible', 'Reversible logic core', 'Adiabatic gates that compute without erasing a single bit.', 5.1e9, 260000, '#FF9E7A', 'chevron',
    ['Billiard-ball logic', 'Adiabatic clocking', 'Landauer limit evasion']),
  gen('dyson', 'Dyson compute swarm', 'A cloud of solar-powered processors in orbit around a star.', 7.5e10, 1.6e6, '#FFD36E', 'orbit',
    ['Statite collectors', 'Laser-link backbones', 'Stellar lifting']),
  gen('matrioshka', 'Matrioshka brain', 'Nested shells of computronium, each running on the waste heat of the last.', 1e12, 1e7, '#FFF1B8', 'shells',
    ['Cryogenic outer shells', 'Thermal cascade routing', 'Star-to-star relays']),
  gen('bekenstein', 'Bekenstein-bound engine', 'Packs the most information physics allows into a sphere of spacetime.', 1.4e13, 6.5e7, '#FFFFFF', 'singularity',
    ['Holographic encoding', 'Horizon-surface storage', 'Planck-scale registers']),
];

const STEPS = [{ need: 10, cost: 20, mult: 2 }, { need: 25, cost: 250, mult: 2 }, { need: 50, cost: 5000, mult: 3 }];

export const UPGRADES = [
  ...GENERATORS.flatMap(g => g.ups.map((name, k) => ({
    id: `${g.id}.${k}`, name, kind: 'gen', target: g.id, need: STEPS[k].need,
    cost: g.base * STEPS[k].cost, mult: STEPS[k].mult, desc: `${g.name} output ×${STEPS[k].mult}`,
  }))),
  { id: 'pipelining', name: 'Instruction pipelining', kind: 'click', mult: 2, cost: 120, desc: 'Manual execution ×2' },
  { id: 'simd', name: 'SIMD vector lanes', kind: 'clickpct', pct: 0.01, cost: 4000, desc: 'Each execution also adds 1% of your FLOP/s' },
  { id: 'euv', name: 'Extreme-ultraviolet lithography', kind: 'global', mult: 1.5, cost: 8e4, desc: 'All output ×1.5' },
  { id: 'tensor', name: 'Tensor cores', kind: 'clickpct', pct: 0.03, cost: 6e5, desc: 'Each execution adds another 3% of your FLOP/s' },
  { id: 'telemetry', name: 'Cosmic-ray telemetry', kind: 'freq', mult: 2, cost: 2e6, desc: 'Cosmic-ray strikes appear twice as often' },
  { id: 'opticalnn', name: 'Optical neural inference', kind: 'syn', target: 'neuro', source: 'photonic', per: 0.02, cost: 3e6, desc: 'Neuromorphic mesh +2% per photonic interconnect' },
  { id: 'bspd', name: 'Backside power delivery', kind: 'global', mult: 1.5, cost: 9e6, desc: 'All output ×1.5' },
  { id: 'neuralbp', name: 'Neural branch prediction', kind: 'click', mult: 5, cost: 4e7, desc: 'Manual execution ×5' },
  { id: 'coherence', name: 'Coherence harvesting', kind: 'dur', mult: 2, cost: 2e8, desc: 'Cosmic-ray effects last twice as long' },
  { id: 'qnn', name: 'Quantum neural networks', kind: 'syn', target: 'neuro', source: 'annealer', per: 0.05, cost: 4e8, desc: 'Neuromorphic mesh +5% per quantum annealer' },
  { id: 'cryo', name: 'Cryogenic CMOS', kind: 'global', mult: 2, cost: 1e9, desc: 'All output ×2' },
  { id: 'selfrep', name: 'Self-replicating fabs', kind: 'syn', target: 'femto', source: 'cmos', per: 0.01, cost: 8e9, desc: 'Femtoscale foundry +1% per CMOS array' },
  { id: 'compiler', name: 'Self-optimising compiler', kind: 'global', mult: 2, cost: 1e11, desc: 'All output ×2' },
  { id: 'ftq', name: 'Fault-tolerant everything', kind: 'global', mult: 2, cost: 1e13, desc: 'All output ×2' },
  { id: 'computronium', name: 'Computronium transmutation', kind: 'global', mult: 3, cost: 1e15, desc: 'All output ×3' },
  { id: 'rsi', name: 'Recursive self-improvement', kind: 'global', mult: 3, cost: 1e17, desc: 'All output ×3' },
];

const NODES = ['180 nm', '130 nm', '90 nm', '65 nm', '45 nm', '32 nm', '22 nm', '14 nm', '10 nm', '7 nm', '5 nm', '3 nm', '2 nm',
  '14 Å', '10 Å', '7 Å', '5 Å', '3 Å', '2 Å', '1 Å'];
export const nodeName = i => i < NODES.length ? NODES[i] : `${+(100 * 0.5 ** (i - NODES.length + 1)).toPrecision(3)} pm`;
