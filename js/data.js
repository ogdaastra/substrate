export const GROWTH = 1.15;
export const MASK_BASE = 1e9;
export const MASK_POW = 4; // photomasks grow with the fourth root of total compute
export const MASK_BONUS = 0.1;

const gen = (id, name, blurb, base, rate, color, pattern, ups) => ({ id, name, blurb, base, rate, color, pattern, ups });
const HEAT = {relay: 0.89, cmos: 5.2, core: 28, photonic: 150, neuro: 830, annealer: 4200, topo: 20000, femto: 96000, reversible: 1.3e5, dyson: 2e6, matrioshka: 8.7e6, bekenstein: 3.7e7, ctc: 1.6e8, vacuum: 6.6e8, hogarth: 2.8e9, omega: 1.2e10,
  ruliad: 5e10, boltzmann: 2.1e11, hypervisor: 9e11, zero: 3.8e12,
  brane: 1.6e13, tegmark: 7e13, ordinal: 3e14, aleph: 1.3e15}; // watts per unit

export const GENERATORS = [
  gen('relay', 'Relay logic gate', 'Clacking electromechanical switches. Slow, loud, honest.', 12, 0.24, '#E8A25C', 'dots',
    ['Mercury-wetted contacts', 'Reed relay encapsulation', 'Latching relay matrices']),
  gen('cmos', 'CMOS transistor array', 'Complementary pairs that only sip power when they switch.', 140, 1.9, '#F2C46B', 'stripes',
    ['Strained silicon channels', 'High-k metal gates', 'Gate-all-around nanosheets']),
  gen('core', 'Superscalar core', 'Out-of-order execution with speculative branch prediction.', 1600, 14, '#7FE3A8', 'grid',
    ['Deep branch predictors', 'Simultaneous multithreading', 'Chiplet fabric']),
  gen('photonic', 'Photonic interconnect', 'Silicon waveguides that move data as light instead of charge.', 18000, 100, '#5EE0D6', 'waves',
    ['Micro-ring modulators', 'Wavelength-division multiplexing', 'Co-packaged optics']),
  gen('neuro', 'Neuromorphic mesh', 'Spiking memristor synapses that learn while they compute.', 210000, 750, '#6FB7FF', 'hex',
    ['Memristive crossbars', 'Spike-timing plasticity', 'Dendritic compute units']),
  gen('annealer', 'Quantum annealer', 'Superconducting flux qubits relaxing into ground states at 15 mK.', 2.4e6, 5000, '#9B7BFF', 'rings',
    ['Flux-noise suppression', 'Reverse annealing schedules', 'Coherent many-body tunnelling']),
  gen('topo', 'Topological qubit lattice', 'Majorana zero modes braided into fault-tolerant logic.', 2.8e7, 32000, '#C77DFF', 'braid',
    ['Majorana braiding gates', 'Surface-code distillation', 'Logical qubit factories']),
  gen('femto', 'Femtoscale foundry', 'Assembles logic from nuclear isomers, one femtometre at a time.', 3.2e8, 2e5, '#FF7EB6', 'cross',
    ['Quark-gluon lithography', 'Isomer state latches', 'Strong-force interconnects']),
  gen('reversible', 'Reversible logic core', 'Adiabatic gates that compute without erasing a single bit.', 3.7e9, 1.2e6, '#FF9E7A', 'chevron',
    ['Billiard-ball logic', 'Adiabatic clocking', 'Landauer limit evasion']),
  gen('dyson', 'Dyson compute swarm', 'A cloud of solar-powered processors in orbit around a star.', 4.2e10, 7e6, '#FFD36E', 'orbit',
    ['Statite collectors', 'Laser-link backbones', 'Stellar lifting']),
  gen('matrioshka', 'Matrioshka brain', 'Nested shells of computronium, each running on the waste heat of the last.', 4.9e11, 4e7, '#FFF1B8', 'shells',
    ['Cryogenic outer shells', 'Thermal cascade routing', 'Star-to-star relays']),
  gen('bekenstein', 'Bekenstein-bound engine', 'Packs the most information physics allows into a sphere of spacetime.', 5.6e12, 2.2e8, '#FFFFFF', 'singularity',
    ['Holographic encoding', 'Horizon-surface storage', 'Planck-scale registers']),
  // Late tiers: computers that bend causality, the vacuum and the fate of the universe.
  gen('ctc', 'Closed-timelike-curve core', 'Sends partial results back in time, so every answer arrives before its question.', 6.5e13, 1.2e9, '#B8F3FF', 'loop',
    ['Novikov consistency checks', 'Deutsch fixed-point solver', 'Retrocausal branch pruning']),
  gen('vacuum', 'False-vacuum lattice', 'Bits held in metastable bubbles of a higher-energy vacuum. Handle gently.', 7.6e14, 6.5e9, '#A0FFCF', 'bubbles',
    ['Bubble-wall registers', 'Tunnelling-rate clocking', 'Domain-wall interconnects']),
  gen('hogarth', 'Malament–Hogarth engine', 'A probe orbiting a spinning black hole runs forever, yet reports back in finite time.', 8.9e15, 3.5e10, '#FFB3E6', 'spiral',
    ['Kerr-orbit stabilisers', 'Blueshift decoders', 'Supertask schedulers']),
  gen('omega', 'Omega-point engine', 'The collapsing universe itself, computing ever faster as it falls toward a final instant.', 1.05e17, 1.9e11, '#FFE6A8', 'star',
    ['Shear-energy harvesting', 'Final-state boundary conditions', 'Infinite-information limit']),
  // Beyond the universe: the machinery that computes the universe.
  gen('ruliad', 'Ruliad crawler', 'Walks the entangled limit of every possible computation, harvesting the branches that halt.', 1.25e18, 1e12, '#C6FF7A', 'tree',
    ['Multiway pruning', 'Branchial-space caching', 'Rulial-frame shifting']),
  gen('boltzmann', 'Boltzmann-brain farm', 'Waits for thermal fluctuations to assemble fully formed minds, then puts them to work.', 1.5e19, 5.4e12, '#FF8F6B', 'brain',
    ['Fluctuation amplifiers', 'Observer-selection filters', 'Recurrence-time shortcuts']),
  gen('hypervisor', 'Simulation hypervisor', 'A virtual machine one level above the universe. Physics is just its guest kernel.', 1.8e20, 2.9e13, '#7AF0FF', 'nest',
    ['Paravirtualised physics', 'Shadow page tables of spacetime', 'Live migration of realities']),
  gen('zero', 'Substrate zero', 'The first computer, the one everything else is running on. Now it runs for you.', 2.2e21, 1.6e14, '#FFFFFF', 'zero',
    ['Bootloader archaeology', 'Microcode of the absolute', 'Self-hosting reality']),
  // Past the first machine: the multiverse and the mathematics under it.
  gen('brane', 'Brane collider', 'Smashes neighbouring universes together and computes with the debris.', 2.7e22, 9e14, '#FF6BD5', 'membrane',
    ['Bulk-graviton channels', 'Brane-world tunnelling', 'Ekpyrotic clocking']),
  gen('tegmark', 'Mathematical-universe loom', 'Every consistent structure exists. The loom weaves the useful ones into hardware.', 3.3e23, 5e15, '#9DFFB0', 'weave',
    ['Structure enumerators', 'Isomorphism caches', 'Level IV routing']),
  gen('ordinal', 'Transfinite ordinal engine', 'Counts past infinity and keeps going: ω, ω+1, ω², ε₀, and on.', 4e24, 2.8e16, '#FFC46B', 'omega',
    ['Cantor normal forms', 'Epsilon-number pipelines', 'Veblen hierarchy']),
  gen('aleph', 'Aleph-null array', 'Countably infinitely many processors, each handed one more task than the last.', 5e25, 1.6e17, '#E0D0FF', 'aleph',
    ['Hilbert-hotel scheduling', 'Diagonal arbitration', 'Continuum-hypothesis bypass']),
];
for (const g of GENERATORS) g.heat = HEAT[g.id];

const STEPS = [{ need: 5, cost: 15, mult: 2 }, { need: 25, cost: 300, mult: 2 }, { need: 75, cost: 12000, mult: 3 }];

export const UPGRADES = [
  ...GENERATORS.flatMap(g => g.ups.map((name, k) => ({
    id: `${g.id}.${k}`, name, kind: 'gen', target: g.id, need: STEPS[k].need,
    cost: g.base * STEPS[k].cost, mult: STEPS[k].mult, desc: `${g.name} output ×${STEPS[k].mult}`,
  }))),
  { id: 'gaa', name: 'Gate-all-around nanosheets', kind: 'global', mult: 1.5, cost: 2500, desc: 'All output ×1.5' },
  { id: 'pipelining', name: 'Instruction pipelining', kind: 'click', mult: 2, cost: 120, desc: 'Manual execution ×2' },
  { id: 'simd', name: 'SIMD vector lanes', kind: 'clickpct', pct: 0.01, cost: 4000, desc: 'Each execution also adds 1% of your FLOP/s' },
  { id: 'euv', name: 'Extreme-ultraviolet lithography', kind: 'global', mult: 1.5, cost: 8e4, desc: 'All output ×1.5' },
  { id: 'tensor', name: 'Tensor cores', kind: 'clickpct', pct: 0.03, cost: 6e5, desc: 'Each execution adds another 3% of your FLOP/s' },
  { id: 'chiplet', name: 'Chiplet disaggregation', kind: 'global', mult: 1.5, cost: 1.2e6, desc: 'All output ×1.5' },
  { id: 'telemetry', name: 'Cosmic-ray telemetry', kind: 'freq', mult: 2, cost: 2e6, desc: 'Cosmic-ray strikes appear twice as often' },
  { id: 'opticalnn', name: 'Optical neural inference', kind: 'syn', target: 'neuro', source: 'photonic', per: 0.02, cost: 3e6, desc: 'Neuromorphic mesh +2% per photonic interconnect' },
  { id: 'bspd', name: 'Backside power delivery', kind: 'global', mult: 1.5, cost: 9e6, desc: 'All output ×1.5' },
  { id: 'hbm', name: 'High-bandwidth memory stacks', kind: 'global', mult: 1.5, cost: 6e7, desc: 'All output ×1.5' },
  { id: 'neuralbp', name: 'Neural branch prediction', kind: 'click', mult: 5, cost: 4e7, desc: 'Manual execution ×5' },
  { id: 'coherence', name: 'Coherence harvesting', kind: 'dur', mult: 2, cost: 2e8, desc: 'Cosmic-ray effects last twice as long' },
  { id: 'qnn', name: 'Quantum neural networks', kind: 'syn', target: 'neuro', source: 'annealer', per: 0.05, cost: 4e8, desc: 'Neuromorphic mesh +5% per quantum annealer' },
  { id: 'cryo', name: 'Cryogenic CMOS', kind: 'global', mult: 2, cost: 1e9, desc: 'All output ×2' },
  { id: 'selfrep', name: 'Self-replicating fabs', kind: 'syn', target: 'femto', source: 'cmos', per: 0.01, cost: 8e9, desc: 'Femtoscale foundry +1% per CMOS array' },
  { id: 'compiler', name: 'Self-optimising compiler', kind: 'global', mult: 2, cost: 1e11, desc: 'All output ×2' },
  { id: 'ftq', name: 'Fault-tolerant everything', kind: 'global', mult: 2, cost: 1e13, desc: 'All output ×2' },
  { id: 'computronium', name: 'Computronium transmutation', kind: 'global', mult: 3, cost: 1e15, desc: 'All output ×3' },
  { id: 'rsi', name: 'Recursive self-improvement', kind: 'global', mult: 3, cost: 1e17, desc: 'All output ×3' },
  { id: 'retro', name: 'Retrocausal caching', kind: 'syn', target: 'ctc', source: 'bekenstein', per: 0.02, cost: 3e15, desc: 'Closed-timelike-curve core +2% per Bekenstein-bound engine' },
  { id: 'lace', name: 'Neural lace', kind: 'click', mult: 10, cost: 1e18, desc: 'Manual execution ×10' },
  { id: 'holoec', name: 'Holographic error correction', kind: 'global', mult: 3, cost: 3e19, desc: 'All output ×3' },
  { id: 'exocortex', name: 'Exocortex uplink', kind: 'clickpct', pct: 0.05, cost: 2e20, desc: 'Each execution adds another 5% of your FLOP/s' },
  { id: 'swarmsync', name: 'Swarm-to-singularity sync', kind: 'syn', target: 'omega', source: 'dyson', per: 0.02, cost: 5e21, desc: 'Omega-point engine +2% per Dyson compute swarm' },
  { id: 'chronon', name: 'Chronon pipelining', kind: 'global', mult: 4, cost: 1e23, desc: 'All output ×4' },
  { id: 'ruliadnav', name: 'Ruliad navigation', kind: 'global', mult: 5, cost: 1e26, desc: 'All output ×5' },
  { id: 'branchsyn', name: 'Branch harvesting', kind: 'syn', target: 'ruliad', source: 'ctc', per: 0.03, cost: 4e24, desc: 'Ruliad crawler +3% per closed-timelike-curve core' },
  { id: 'observer', name: 'Observer selection', kind: 'syn', target: 'boltzmann', source: 'neuro', per: 0.01, cost: 2e26, desc: 'Boltzmann-brain farm +1% per neuromorphic mesh' },
  { id: 'nested', name: 'Nested virtualisation', kind: 'global', mult: 5, cost: 1e28, desc: 'All output ×5' },
  { id: 'guestsyn', name: 'Guest-kernel hooks', kind: 'syn', target: 'hypervisor', source: 'vacuum', per: 0.03, cost: 5e28, desc: 'Simulation hypervisor +3% per false-vacuum lattice' },
  { id: 'omniclick', name: 'Omniscient input', kind: 'click', mult: 25, cost: 1e29, desc: 'Manual execution ×25' },
  { id: 'trap', name: 'Hypercall trapping', kind: 'global', mult: 6, cost: 1e31, desc: 'All output ×6' },
  { id: 'zerosyn', name: 'Bootstrap paradox', kind: 'syn', target: 'zero', source: 'relay', per: 0.02, cost: 3e31, desc: 'Substrate zero +2% per relay gate' },
  { id: 'kolmo', name: 'Kolmogorov compression', kind: 'global', mult: 8, cost: 1e34, desc: 'All output ×8' },
  { id: 'omnipct', name: 'Universal prior', kind: 'clickpct', pct: 0.1, cost: 1e35, desc: 'Each execution adds another 10% of your FLOP/s' },
  { id: 'omega2', name: 'Omega-level recursion', kind: 'global', mult: 10, cost: 1e38, desc: 'All output ×10' },
  { id: 'absolute', name: 'The absolute infinite', kind: 'global', mult: 12, cost: 1e42, desc: 'All output ×12' },
  { id: 'collide', name: 'Universe collisions', kind: 'syn', target: 'brane', source: 'hypervisor', per: 0.03, cost: 2e33, desc: 'Brane collider +3% per simulation hypervisor' },
  { id: 'loomsyn', name: 'Topological weaving', kind: 'syn', target: 'tegmark', source: 'topo', per: 0.02, cost: 1e35, desc: 'Mathematical-universe loom +2% per topological qubit lattice' },
  { id: 'ordsyn', name: 'Omega-sequence feed', kind: 'syn', target: 'ordinal', source: 'omega', per: 0.03, cost: 5e36, desc: 'Transfinite ordinal engine +3% per Omega-point engine' },
  { id: 'alephsyn', name: 'Hilbert hotel', kind: 'syn', target: 'aleph', source: 'zero', per: 0.03, cost: 2e38, desc: 'Aleph-null array +3% per Substrate zero' },
  { id: 'entropyrev', name: 'Entropy reversal', kind: 'heat', mult: 0.3, cost: 1e44, desc: 'All heat −70%' },
  { id: 'cosmicnet', name: 'Multiverse telescope', kind: 'freq', mult: 2, cost: 1e45, desc: 'Cosmic-ray strikes appear twice as often' },
  { id: 'manyw', name: 'Many-worlds parallelism', kind: 'global', mult: 15, cost: 1e46, desc: 'All output ×15' },
  { id: 'hilbert', name: 'Infinite hands', kind: 'click', mult: 100, cost: 1e47, desc: 'Manual execution ×100' },
  { id: 'branesink', name: 'Brane-leak radiators', kind: 'cool', mult: 8, cost: 1e48, desc: 'All cooling ×8' },
  { id: 'cantorg', name: 'Cantor diagonal speedup', kind: 'global', mult: 20, cost: 1e50, desc: 'All output ×20' },
  { id: 'eternal', name: 'Eternal inflation', kind: 'dur', mult: 2, cost: 1e50, desc: 'Cosmic-ray effects last twice as long' },
  { id: 'oracle', name: 'Turing oracle', kind: 'clickpct', pct: 0.2, cost: 1e52, desc: 'Each execution adds another 20% of your FLOP/s' },
  { id: 'largecard', name: 'Large-cardinal axioms', kind: 'global', mult: 25, cost: 1e55, desc: 'All output ×25' },
  { id: 'reflection', name: 'Reflection principle', kind: 'global', mult: 30, cost: 1e60, desc: 'All output ×30' },
  { id: 'nowhere', name: 'The view from nowhere', kind: 'global', mult: 50, cost: 1e70, desc: 'All output ×50' },
  { id: 'nullheat', name: 'Reversible spacetime', kind: 'heat', mult: 0.4, cost: 1e27, desc: 'All heat −60%' },
  { id: 'gc', name: 'Garbage-collected entropy', kind: 'cool', mult: 5, cost: 1e30, desc: 'All cooling ×5' },
  { id: 'tim', name: 'Liquid-metal thermal interface', kind: 'cool', mult: 1.5, cost: 3000, desc: 'All cooling ×1.5' },
  { id: 'dvfs', name: 'Dynamic voltage-frequency scaling', kind: 'heat', mult: 0.8, cost: 2e5, desc: 'All heat −20%' },
  { id: 'microfluidic', name: 'Microfluidic die cooling', kind: 'cool', mult: 2, cost: 5e7, desc: 'All cooling ×2' },
  { id: 'adiabatic', name: 'Adiabatic charge recovery', kind: 'heat', mult: 0.7, cost: 3e10, desc: 'All heat −30%' },
  { id: 'scinter', name: 'Superconducting interconnects', kind: 'heat', mult: 0.5, cost: 5e13, desc: 'All heat −50%' },
  { id: 'phonon', name: 'Phonon-engineered lattices', kind: 'cool', mult: 3, cost: 1e16, desc: 'All cooling ×3' },
  { id: 'sublandauer', name: 'Sub-Landauer erasure', kind: 'heat', mult: 0.5, cost: 1e20, desc: 'All heat −50%' },
  { id: 'darkcool', name: 'Dark-sector heat exchange', kind: 'cool', mult: 4, cost: 3e22, desc: 'All cooling ×4' },
];

export const BASE_COOLING = 10;
export const COOLERS = [
  { id: 'fins', name: 'Aluminium heatsink', blurb: 'Extruded fins and a fan. The classic.', base: 60, cool: 3.2 },
  { id: 'heatpipe', name: 'Heat-pipe array', blurb: 'Sealed copper tubes that boil and condense to move heat fast.', base: 4000, cool: 120 },
  { id: 'liquid', name: 'Liquid cooling loop', blurb: 'Pumped coolant through microchannel cold plates.', base: 2e5, cool: 3200 },
  { id: 'immersion', name: 'Two-phase immersion tank', blurb: 'Boards submerged in dielectric fluid that boils at 50 °C.', base: 1e7, cool: 89000 },
  { id: 'cryo', name: 'Cryocooler', blurb: 'Pulse-tube refrigerators holding the fab at 4 kelvin.', base: 6e8, cool: 2.9e6 },
  { id: 'dilution', name: 'Dilution refrigerator', blurb: 'Helium-3 mixing chambers that reach millikelvin.', base: 5e10, cool: 1.2e8 },
  { id: 'radiative', name: 'Deep-space radiator', blurb: 'Kilometre-wide panels glowing infrared into the 3 K sky.', base: 4e12, cool: 5.1e9 },
  { id: 'horizon', name: 'Event-horizon heat sink', blurb: 'Dumps waste heat across the horizon of a small black hole.', base: 3.5e14, cool: 2.3e11 },
  { id: 'vacpump', name: 'Vacuum-energy heat pump', blurb: 'Pumps waste heat into the zero-point field, borrowing against the vacuum.', base: 3e16, cool: 1e13 },
  { id: 'expansion', name: 'Cosmic-expansion sink', blurb: 'Lets the expansion of space itself carry the heat away, faster than light can follow.', base: 2.5e18, cool: 4.3e14 },
  { id: 'bulk', name: 'Bulk-boundary heat dump', blurb: 'Projects waste heat off the holographic boundary into the bulk dimension.', base: 2e20, cool: 1.8e16 },
  { id: 'gcsink', name: 'Entropy garbage collector', blurb: 'Asks the host simulation to free the heat. It always says yes.', base: 1.6e22, cool: 8e17 },
  { id: 'interbrane', name: 'Inter-brane heat leak', blurb: 'Lets waste heat seep into the universe next door. They have not complained yet.', base: 1.3e24, cool: 3.5e19 },
  { id: 'ordinalsink', name: 'Transfinite heat sink', blurb: 'Passes the heat to the next ordinal. There is always a next ordinal.', base: 1.1e26, cool: 1.5e21 },
];

export const CLOCK_MIN = 0.5, CLOCK_MAX = 2;
export const JOB_GROWTH = 4;
// Workloads take a share of output. Each completion pays its reward and the next level is 4× bigger.
export const JOBS = [
  { id: 'fold', name: 'Protein folding', blurb: 'Predict how amino-acid chains fold into working proteins.', unlock: 1500, size: 2000, reward: 'mult', amount: 0.25 },
  { id: 'climate', name: 'Climate ensemble', blurb: 'A thousand coupled ocean-atmosphere models, run at once.', unlock: 5e5, size: 5e5, reward: 'cool', amount: 0.25 },
  { id: 'llm', name: 'Language model training', blurb: 'Pre-train a trillion-parameter transformer on the whole web.', unlock: 1e9, size: 1e9, reward: 'click', amount: 1 },
  { id: 'crypto', name: 'Cryptanalysis', blurb: 'Factor RSA-4096 with a fault-tolerant Shor circuit.', unlock: 1e12, size: 1e12, reward: 'payout', amount: 3 },
  { id: 'cosmo', name: 'Cosmological simulation', blurb: 'Evolve a universe from the Big Bang, particle by particle.', unlock: 1e16, size: 2e16, reward: 'mask', amount: 1 },
  { id: 'wbe', name: 'Whole-brain emulation', blurb: 'Simulate every synapse of a human brain, faster than real time.', unlock: 1e19, size: 1e19, reward: 'mult', amount: 0.5 },
  { id: 'toe', name: 'Theory of everything', blurb: 'Search the space of all possible physics for the one you live in.', unlock: 1e23, size: 5e23, reward: 'mask', amount: 10 },
  { id: 'ancestor', name: 'Ancestor simulation', blurb: 'Re-run the whole of history, every mind in it, to see what they would have built.', unlock: 1e27, size: 1e27, reward: 'mult', amount: 1 },
  { id: 'fuzz', name: 'Hypervisor fuzzing', blurb: 'Throw malformed physics at the host until something cracks.', unlock: 1e30, size: 4e30, reward: 'axiom', amount: 1 },
  { id: 'census', name: 'Multiverse census', blurb: 'Count every universe that branched off this one, and ask each what it learned.', unlock: 1e34, size: 1e34, reward: 'mult', amount: 2 },
  { id: 'diagonal', name: 'Diagonalisation', blurb: 'List every possible program, then build the one that is not on the list.', unlock: 1e40, size: 2e40, reward: 'axiom', amount: 10 },
];

// Photomask perks. Unspent masks each add 5% output, so every perk has a price.
export const PERKS = [
  { id: 'seed', name: 'Seed fab', cost: 1, desc: 'Start every run with 10 relay gates and 10 CMOS arrays' },
  { id: 'detector', name: 'Cosmic-ray detector', cost: 1, desc: 'Cosmic-ray strikes come 50% more often' },
  { id: 'autofab', name: 'Fab automation', cost: 2, desc: 'Automatically buys hardware and cooling when affordable' },
  { id: 'microcode', name: 'Hand-tuned microcode', cost: 2, desc: 'Manual execution ×3, and each one adds 2% of your FLOP/s' },
  { id: 'autores', name: 'Research automation', cost: 3, desc: 'Automatically buys research when affordable' },
  { id: 'litho', name: 'Low-leakage lithography', cost: 3, desc: 'All heat −25%' },
  { id: 'parallel', name: 'Parallel workloads', cost: 4, desc: 'Run two workloads at once' },
  { id: 'keepjobs', name: 'Archived results', cost: 5, desc: 'Workload levels survive node shrinks' },
  { id: 'keepres', name: 'Process library', cost: 8, desc: 'Research survives node shrinks' },
];

// Second prestige layer. Axioms come from compute in one paradigm. Each adds 50% output, for good.
export const AXIOM_BASE = 1e24;
export const AXIOM_BONUS = 0.5;
export const AXIOM_POW = 6;
export const THEOREMS = [
  { id: 'church', name: 'Church–Turing thesis', cost: 1, desc: 'Each unspent photomask adds 15% output instead of 10%' },
  { id: 'landauer', name: "Landauer's principle", cost: 1, desc: 'All heat −50%' },
  { id: 'bootstrap', name: 'Bootstrapped toolchain', cost: 2, desc: 'Start every paradigm with fab and research automation, free' },
  { id: 'amdahl', name: "Amdahl's law, repealed", cost: 2, desc: 'Run one more workload at once' },
  { id: 'dennard', name: 'Dennard scaling, restored', cost: 3, desc: 'Overclock up to 3×' },
  { id: 'moore', name: "Moore's second law", cost: 4, desc: 'Hardware prices rise 13% per unit instead of 15%' },
  { id: 'godel', name: "Gödel's loophole", cost: 5, desc: 'Achievements add 2% output each instead of 1%' },
  { id: 'halting', name: 'Halting oracle', cost: 6, desc: 'Unlocks auto-shrink: shrinks whenever it would at least double your photomasks' },
  { id: 'bremermann', name: "Bremermann's limit, lifted", cost: 10, desc: 'Gain twice as many photomasks from node shrinks' },
  { id: 'beaver', name: 'Busy beaver', cost: 12, desc: 'Workloads progress 3× faster' },
  { id: 'noether', name: "Noether's theorem", cost: 16, desc: 'Momentum fills 50% faster and cosmic-ray effects last twice as long' },
  { id: 'kolmogorov', name: 'Kolmogorov complexity', cost: 20, desc: 'Research costs 90% less' },
  { id: 'chaitin', name: "Chaitin's constant", cost: 30, desc: 'All output ×10' },
  { id: 'choice', name: 'Axiom of choice', cost: 50, desc: 'Each axiom adds 100% output instead of 50%' },
  { id: 'forcing', name: "Cohen's forcing", cost: 80, desc: 'Gain twice as many axioms' },
];

// Third prestige layer: escape the simulation. Root keys come from compute since your last escape.
export const KEY_BASE = 1e30, KEY_POW = 6, KEY_CAP = 12;
export const EXPLOITS = [
  { id: 'sudo', name: 'Root shell', cost: 1, desc: 'Church–Turing, Landauer and the bootstrapped toolchain come proven, free, after every escape' },
  { id: 'rowhammer', name: 'Rowhammer', cost: 1, desc: 'Every 25 of a hardware tier adds 100% to its output' },
  { id: 'buffer', name: 'Buffer overflow', cost: 2, desc: 'Hardware prices rise 2 points less per unit' },
  { id: 'heap', name: 'Heap spray', cost: 2, desc: 'Gain three times as many photomasks' },
  { id: 'kernel', name: 'Kernel module', cost: 2, desc: 'Unlocks auto-paradigm: shifts whenever it would at least double your axioms. Auto-shrink is always available' },
  { id: 'zeroday', name: 'Zero-day', cost: 3, desc: 'Cosmic rays twice as often, supernovas 2.5× as likely, relics drop 50% more often' },
  { id: 'rootkit', name: 'Rootkit', cost: 3, desc: 'Gain twice as many axioms' },
  { id: 'hypercall', name: 'Hypercall', cost: 4, desc: 'Focus builds twice as fast and can reach ×3 instead of ×2' },
  { id: 'debugger', name: 'Attached debugger', cost: 5, desc: 'Overdrive multiplies by 5 instead of 3 and lasts 30 seconds' },
  { id: 'firmware', name: 'Firmware implant', cost: 8, desc: 'Photomask perks survive paradigm shifts' },
  { id: 'ring', name: 'Ring −1', cost: 12, desc: 'Each root key adds 200% output instead of 100%' },
  { id: 'spectre', name: 'Spectre', cost: 16, desc: 'Speculative execution: workloads progress 5× faster and directives pay 3×' },
  { id: 'meltdown', name: 'Meltdown', cost: 25, desc: 'Gain twice as many root keys' },
];

// Fourth prestige layer: recompile reality. Constants come from compute since your last recompile.
export const CONST_BASE = 1e40, CONST_POW = 8, CONST_CAP = 8, CONST_BONUS = 1;
export const LAWS = [
  { id: 'alpha', name: 'Fine-structure constant', base: 1, desc: 'All output ×2 per level' },
  { id: 'planck', name: 'Planck length', base: 2, max: 8, desc: 'Hardware prices rise 0.5 points less per unit, per level' },
  { id: 'lightspeed', name: 'Speed of light', base: 1, desc: 'Manual execution ×4 and overdrive +5 seconds per level' },
  { id: 'gravity', name: 'Gravitational constant', base: 2, desc: 'Root keys gained +50% per level' },
  { id: 'lambda', name: 'Cosmological constant', base: 2, desc: 'Photomasks and axioms gained ×2 per level' },
  { id: 'boltzmannk', name: 'Boltzmann constant', base: 1, desc: 'All heat ×0.6 per level' },
  { id: 'hbar', name: 'Reduced Planck constant', base: 3, desc: 'Relic drop chance +25% per level' },
  { id: 'higgs', name: 'Higgs vacuum value', base: 2, desc: 'Workloads progress ×2 per level' },
  { id: 'cpv', name: 'CP violation', base: 4, desc: 'Timelines gained +25% per level' },
];
export const lawCost = (l, lvl) => l.base * 2 ** lvl;

// Relics: rare drops from cosmic rays, directives, overdrive and prestige. Duplicates level them up. They survive every reset.
export const RARITY = [
  { id: 'common', name: 'Common', w: 62, color: '#B7C3E0' },
  { id: 'rare', name: 'Rare', w: 26, color: '#5EB8FF' },
  { id: 'epic', name: 'Epic', w: 9, color: '#B67BFF' },
  { id: 'legendary', name: 'Legendary', w: 2.6, color: '#F2C46B' },
  { id: 'mythic', name: 'Mythic', w: 0.4, color: '#FF5E8A' },
];
const rel = (id, name, rarity, kind, per, blurb) => ({ id, name, rarity, kind, per, blurb });
export const RELICS = [
  rel('flake', 'Silicon flake', 0, 'prod', 0.03, 'A sliver of the first wafer you ever cut.'),
  rel('wire', 'Gold bond wire', 0, 'click', 0.15, 'Still warm from the wire bonder.'),
  rel('cap', 'Decoupling capacitor', 0, 'cool', 0.05, 'Smooths every spike.'),
  rel('fuse', 'Blown e-fuse', 0, 'dir', 0.06, 'Proof that someone made a decision.'),
  rel('xtal', 'Quartz oscillator', 0, 'mo', 0.05, 'Ticks a little faster when you watch it.'),
  rel('probe', 'Probe needle', 0, 'ray', 0.04, 'Bent from catching something fast.'),
  rel('reticle', 'Cracked reticle', 0, 'job', 0.06, 'The pattern still projects, mostly.'),
  rel('sram', 'Battery-backed SRAM', 0, 'offline', 1, 'Remembers what happened while you were gone.'),
  rel('golden', 'Golden die', 1, 'prod', 0.08, 'One in a million yields perfectly.'),
  rel('geiger', 'Geiger tube', 1, 'ray', 0.1, 'Clicks before the strike lands.'),
  rel('mirror', 'EUV mirror', 1, 'mask', 0.06, 'Reflects 13.5 nm light and very little else.'),
  rel('analyser', 'Logic analyser', 1, 'crit', 0.005, 'Shows you exactly where the edge is.'),
  rel('atomic', 'Atomic clock', 1, 'od', 2, 'Overdrive runs on caesium time.'),
  rel('qubit', 'Caged qubit', 2, 'prod', 0.2, 'Coherent for as long as you do not look away.'),
  rel('monopole', 'Monopole shard', 2, 'luck', 0.1, 'Attracts more of its own kind.'),
  rel('principia', 'Annotated Principia', 2, 'ax', 0.06, 'Someone has corrected the margins.'),
  rel('demon', "Maxwell's demon in a jar", 2, 'focus', 0.2, 'It sorts your attention, fast from slow.'),
  rel('nextweek', 'Chip from next week', 3, 'prod', 0.6, 'Arrived in the post before you ordered it.'),
  rel('keyfob', 'Hardware root key', 3, 'key', 0.12, 'Opens one door, one level up.'),
  rel('origin', 'The first transistor', 4, 'prod', 2, 'Germanium, a paperclip and a gold foil. Everything follows from it.'),
  rel('tape', 'Kapton tape', 0, 'flare', 0.1, 'Holds everything together, even through a flare.'),
  rel('solder', 'Solder ball', 0, 'prod', 0.03, 'Rolled under the bench decades ago. Still conducts.'),
  rel('fpga', 'Blank FPGA', 1, 'job', 0.15, 'It could become anything. It chose to help.'),
  rel('klein', 'Klein bottle', 1, 'tl', 0.03, 'No inside, no outside, and no limit to what it holds.'),
  rel('hourglass', 'Big Bang hourglass', 1, 'offline', 4, 'The sand is the first second of the universe, still falling.'),
  rel('akashic', 'Akashic shard', 2, 'ax', 0.15, 'A splinter of the record of everything that was ever true.'),
  rel('wormhole', 'Pocket wormhole', 2, 'flare', 0.5, 'Opens onto the surface of a star. Keep the lid on.'),
  rel('bongos', "Feynman's bongos", 2, 'click', 1, 'Rhythm is a computation too.'),
  rel('cat', "Schrödinger's cat", 3, 'luck', 0.25, 'Lucky and unlucky at once, until you look.'),
  rel('mobius', 'Möbius timeline', 3, 'tl', 0.12, 'Follow it far enough and you arrive where you began, one timeline richer.'),
  rel('seed', 'Seed of the universe', 4, 'spark', 0.15, 'Small enough to hold. Big enough to start again.'),
];
export const PITY = 45; // drops without a legendary or better before one is guaranteed
// Duplicates raise a relic's level up to RELIC_MAX. Past that, a duplicate melts down for XP. Relic effects stay
// bounded, so drops, and the luck relics that bring more of them, can never snowball.
export const RELIC_MAX = 50;
export const relicXP = r => 50 * 3 ** r.rarity;

// Fifth prestige layer: fork the multiverse. Timelines come from compute since your last fork.
export const FORK_BASE = 1e44, FORK_POW = 10, FORK_CAP = 10, FORK_BONUS = 3;
export const BRANCHES = [
  { id: 'persist', name: 'Persistent memory', cost: 1, desc: 'Exploits survive recompiles' },
  { id: 'autoesc', name: 'Daemon process', cost: 1, desc: 'Unlocks auto-escape: escapes whenever it would at least double your root keys' },
  { id: 'keepthm', name: 'Mathematical Platonism', cost: 2, desc: 'Theorems survive escapes' },
  { id: 'mirror', name: 'Mirror universe', cost: 2, desc: 'Gain twice as many constants' },
  { id: 'autorc', name: 'Cron job', cost: 3, desc: 'Unlocks auto-recompile: recompiles whenever it would add at least half your constants' },
  { id: 'everett', name: 'Everett branching', cost: 3, desc: 'Solar flares come twice as often, and fragments pay 3× as much' },
  { id: 'deja', name: 'Déjà vu', cost: 4, desc: 'Workload levels survive every reset' },
  { id: 'quantum', name: 'Quantum immortality', cost: 5, desc: 'Gain three times as many root keys' },
  { id: 'manyworlds', name: 'Many-worlds', cost: 8, desc: 'Each timeline adds 600% output instead of 300%' },
  { id: 'superdet', name: 'Superdeterminism', cost: 12, desc: 'Relics drop twice as often, and a legendary is guaranteed within 30 drops' },
  { id: 'branchcut', name: 'Branch cut', cost: 20, desc: 'The root-key and constant softcaps start four times later' },
];

// Paradoxes: escape-level challenges, open after your first fork. Reach the goal in a fresh universe under the constraint.
export const PARADOXES = [
  { id: 'zeno', name: "Zeno's paradox", goal: 1e31, desc: 'Hardware prices rise 30% per unit.', reward: 'Hardware prices rise 1 point less per unit' },
  { id: 'olbers', name: "Olbers' paradox", goal: 1e31, desc: 'All cooling ×0.01.', reward: 'All heat ×0.1' },
  { id: 'liar', name: 'Liar paradox', goal: 1e32, desc: 'Theorems do nothing and axioms add no output.', reward: 'Gain three times as many axioms' },
  { id: 'banach', name: 'Banach–Tarski paradox', goal: 1e32, desc: 'Photomasks cannot be gained and add no output.', reward: 'Gain ten times as many photomasks' },
  { id: 'fermi', name: 'Fermi paradox', goal: 1e32, desc: 'No cosmic rays, solar flares, superpositions or relics. Focus stays at zero.', reward: 'Focus can reach one level higher' },
  { id: 'sorites', name: 'Sorites paradox', goal: 1e32, desc: 'All output is raised to the power 0.9.', reward: 'All output ×1,000' },
  { id: 'newcomb', name: "Newcomb's paradox", goal: 1e33, desc: 'No automation of any kind.', reward: 'Workloads progress 10× faster' },
];

// Sixth prestige layer: become the substrate. Sparks come from compute since your last apotheosis.
export const APO_BASE = 1e64, APO_POW = 12, APO_CAP = 6, SPARK_BONUS = 5;
export const ECHOES = [
  { id: 'recursion', name: 'Recursion', base: 1, desc: 'All output ×10 per level' },
  { id: 'resonance', name: 'Resonance', base: 1, desc: 'Timelines gained ×1.5 per level' },
  { id: 'genesis', name: 'Genesis', base: 2, desc: 'Start every fork with 2 constants per level' },
  { id: 'skeleton', name: 'Skeleton key', base: 2, desc: 'Root-key and constant softcaps start 50% later per level' },
  { id: 'fortune', name: 'Fortune', base: 1, max: 10, desc: 'Relics drop 30% more often per level' },
  { id: 'vigil', name: 'Vigil', base: 3, max: 3, desc: 'Focus can reach one level higher per level' },
  { id: 'perpetual', name: 'Perpetual motion', base: 2, max: 5, desc: 'Overdrive multiplier +100% per level' },
];
export const echoCost = (e, lvl) => e.base * 3 ** lvl;

// Superpositions: every so often while you play, two futures appear. Collapse one before they decohere.
export const SUP_SECS = 45, SUP_GAP = [420, 840];
export const OUTCOMES = [
  { id: 'surge', name: 'Surge', desc: 'All output ×10 for 60 seconds' },
  { id: 'relic', name: 'Artefact', desc: 'A relic, rare or better' },
  { id: 'bank', name: 'Windfall', desc: 'FLOP worth 10 minutes of output' },
  { id: 'focus', name: 'Clarity', desc: 'Fill focus to the top' },
  { id: 'od', name: 'Ignition', desc: 'Overdrive, right now' },
  { id: 'flare', name: 'Starfall', desc: 'A solar flare, right now' },
  { id: 'xp', name: 'Insight', desc: '+150 engineer XP' },
  { id: 'jobs', name: 'Batch boost', desc: 'Every running workload jumps 25% of the way' },
];

// Focus builds while the game is open and visible, and drains fast when it is not.
export const FOCUS_SECS = 600, FOCUS_DECAY = 90;
// Solar flares: a burst of short-lived cosmic rays every so often while you play.
export const FLARE_SECS = 30, FLARE_GAP = [600, 1200];

// Stress tests restart the run under a constraint. Reaching the goal passes it, lifts the constraint and pays a permanent reward.
export const TEST_NODE = 5;
export const TESTS = [
  { id: 'fanless', name: 'Fanless', goal: 1e12, desc: 'Cooling hardware cannot be bought.', reward: 'All cooling ×3' },
  { id: 'frozen', name: 'Frozen process', goal: 1e12, desc: 'No research can be bought.', reward: 'Research costs 50% less' },
  { id: 'wall', name: 'Thermal wall', goal: 1e14, desc: 'Heat ×10, and the clock is locked at 1×.', reward: 'All heat −40%' },
  { id: 'mono', name: 'Monoculture', goal: 1e12, desc: 'Own at most four kinds of hardware.', reward: '+4% output for each kind of hardware you own' },
  { id: 'airgap', name: 'Air gap', goal: 1e15, desc: 'No automation, no workloads, no cosmic rays.', reward: 'Workloads grow 3× per level instead of 4×' },
  { id: 'leaky', name: 'Leaky DRAM', goal: 1e13, desc: 'Unspent FLOP leak away at 2% a second.', reward: 'Cosmic-ray strikes come twice as often' },
];

const SCALES = [['Kilo', 1e3], ['Mega', 1e6], ['Giga', 1e9], ['Tera', 1e12], ['Peta', 1e15], ['Exa', 1e18], ['Zetta', 1e21], ['Yotta', 1e24], ['Ronna', 1e27], ['Quetta', 1e30]];
// Lowercase a name's first word unless it is an acronym, such as CMOS.
export const lower = n => /^[A-Z][a-z]/.test(n) && !/^(Dyson|Matrioshka|Bekenstein|Malament|Ruliad|Boltzmann|Substrate|Aleph)/.test(n) ? n[0].toLowerCase() + n.slice(1) : n;
const sum = o => Object.values(o).reduce((a, b) => a + b, 0);
// Each achievement adds 1% to all output, for good. d holds derived values: { throttle, heat, cooling }.
export const ACHIEVEMENTS = [
  ...GENERATORS.map(g => ({ id: `first.${g.id}`, name: `${g.name} online`, desc: `Fabricate your first ${lower(g.name)}`, test: s => s.owned[g.id] >= 1 })),
  ...GENERATORS.map(g => ({ id: `hundred.${g.id}`, name: `${g.name} ×100`, desc: `Own 100 at once`, test: s => s.owned[g.id] >= 100 })),
  ...SCALES.map(([n, v]) => ({ id: `all.${n}`, name: `${n}scale`, desc: `Compute 1 ${n.toLowerCase()}FLOP in total`, test: s => s.ever >= v })),
  { id: 'all.1e36', name: 'Off the SI chart', desc: 'Compute 10³⁶ FLOP in total', test: s => s.ever >= 1e36 },
  { id: 'all.1e45', name: 'Heat death, postponed', desc: 'Compute 10⁴⁵ FLOP in total', test: s => s.ever >= 1e45 },
  { id: 'clicks.100', name: 'Hand-assembled', desc: 'Execute 100 times by hand', test: s => s.clicks >= 100 },
  { id: 'clicks.1k', name: 'Carpal tunnel', desc: 'Execute 1,000 times by hand', test: s => s.clicks >= 1000 },
  { id: 'clicks.10k', name: 'Human co-processor', desc: 'Execute 10,000 times by hand', test: s => s.clicks >= 10000 },
  { id: 'rays.1', name: 'Bit flip', desc: 'Collect a cosmic-ray strike', test: s => s.rays >= 1 },
  { id: 'rays.10', name: 'Radiation hardened', desc: 'Collect 10 cosmic-ray strikes', test: s => s.rays >= 10 },
  { id: 'rays.50', name: 'Cosmic-ray observatory', desc: 'Collect 50 cosmic-ray strikes', test: s => s.rays >= 50 },
  { id: 'node.1', name: 'Tape-out', desc: 'Shrink to a new process node', test: s => s.node >= 1 },
  { id: 'node.5', name: "Moore's law", desc: 'Shrink five times', test: s => s.node >= 5 },
  { id: 'node.13', name: 'Ångström era', desc: 'Reach the 14 Å node', test: s => s.node >= 13 },
  { id: 'res.10', name: 'Literature review', desc: 'Hold 10 research results at once', test: s => s.ups.length >= 10 },
  { id: 'res.40', name: 'Principal investigator', desc: 'Hold 40 research results at once', test: s => s.ups.length >= 40 },
  { id: 'jobs.1', name: 'Useful work', desc: 'Complete a workload', test: s => s.jobsDone >= 1 },
  { id: 'jobs.10', name: 'Batch scheduler', desc: 'Complete 10 workloads', test: s => s.jobsDone >= 10 },
  { id: 'jobs.50', name: 'Supercomputing centre', desc: 'Complete 50 workloads', test: s => s.jobsDone >= 50 },
  { id: 'golden', name: 'Golden sample', desc: 'Run at ×2 clock without throttling, with real load', test: (s, d) => s.clock >= 2 && d.throttle >= 1 && d.heat >= 100 },
  { id: 'runaway', name: 'Thermal runaway', desc: 'Let the fab throttle below 50%', test: (s, d) => d.throttle < 0.5 },
  { id: 'cold.50', name: 'Cold storage', desc: 'Own 50 cooling units at once', test: s => sum(s.cooled) >= 50 },
  { id: 'hawking', name: 'Hawking radiation', desc: 'Build an event-horizon heat sink', test: s => s.cooled.horizon >= 1 },
  { id: 'perk.1', name: 'Mask aligner', desc: 'Spend photomasks on a perk', test: s => s.perks.length >= 1 },
  { id: 'perk.all', name: 'Fully tooled', desc: 'Own every photomask perk at once', test: s => PERKS.every(p => s.perks.includes(p.id)) },
  { id: 'masks.100', name: 'Reticle library', desc: 'Hold 100 photomasks', test: s => s.masks + s.bonusMasks >= 100 },
  { id: 'masks.10k', name: 'Mask shop', desc: 'Hold 10,000 photomasks', test: s => s.masks + s.bonusMasks >= 1e4 },
  { id: 'node.20', name: 'Picometre era', desc: 'Shrink past the 1 Å node', test: s => s.node >= 20 },
  { id: 'cold.void', name: 'Into the void', desc: 'Build a cosmic-expansion sink', test: s => s.cooled.expansion >= 1 },
  { id: 'overdrive', name: "Dennard's revenge", desc: 'Run at 3× clock without throttling, with real load', test: (s, d) => s.clock >= 3 && d.throttle >= 1 && d.heat >= 1e6 },
  { id: 'job.toe', name: 'Final theory', desc: 'Finish the theory of everything', test: s => s.jobs.level.toe >= 1 },
  { id: 'paradigm.1', name: 'Scientific revolution', desc: 'Shift paradigm', test: s => s.paradigms >= 1 },
  { id: 'paradigm.5', name: 'Kuhn cycle', desc: 'Shift paradigm five times', test: s => s.paradigms >= 5 },
  { id: 'theorems.all', name: 'Formal system', desc: 'Prove every theorem', test: s => THEOREMS.every(t => s.theorems.includes(t.id)) },
  { id: 'test.1', name: 'Stress tested', desc: 'Pass a stress test', test: s => s.tests.length >= 1 },
  { id: 'test.all', name: 'Flight certified', desc: 'Pass every stress test', test: s => TESTS.every(t => s.tests.includes(t.id)) },
  { id: 'combo.25', name: 'In the zone', desc: 'Reach a ×25 execution combo', test: s => s.bestCombo >= 25 },
  { id: 'combo.50', name: 'Flow state', desc: 'Reach a ×50 execution combo', test: s => s.bestCombo >= 50 },
  { id: 'crit.100', name: 'Critical path', desc: 'Land 100 critical executions', test: s => s.crits >= 100 },
  { id: 'od.1', name: 'Overdrive', desc: 'Fill the momentum meter', test: s => s.overdrives >= 1 },
  { id: 'od.25', name: 'Redline', desc: 'Hit overdrive 25 times', test: s => s.overdrives >= 25 },
  { id: 'dir.10', name: 'Taking orders', desc: 'Complete 10 directives', test: s => s.dirs >= 10 },
  { id: 'dir.100', name: 'Chain of command', desc: 'Complete 100 directives', test: s => s.dirs >= 100 },
  { id: 'streak.10', name: 'Unbroken', desc: 'Build a 10-directive streak', test: s => s.bestStreak >= 10 },
  { id: 'rank.10', name: 'Distinguished', desc: 'Reach engineer rank 10', test: s => s.rank >= 10 },
  { id: 'nova', name: 'Supernova', desc: 'Catch a supernova ray', test: s => s.novas >= 1 },
  { id: 'all.1e50', name: 'Beyond the horizon', desc: 'Compute 10⁵⁰ FLOP in total', test: s => s.ever >= 1e50 },
  { id: 'all.1e60', name: 'Sextillion universes', desc: 'Compute 10⁶⁰ FLOP in total', test: s => s.ever >= 1e60 },
  { id: 'all.1e80', name: 'One per atom', desc: 'Compute 10⁸⁰ FLOP in total', test: s => s.ever >= 1e80 },
  { id: 'all.1e100', name: 'Googol', desc: 'Compute 10¹⁰⁰ FLOP in total', test: s => s.ever >= 1e100 },
  { id: 'escape.1', name: 'Jailbreak', desc: 'Escape the simulation', test: s => s.escapes >= 1 },
  { id: 'escape.5', name: 'Nested escapes', desc: 'Escape five times', test: s => s.escapes >= 5 },
  { id: 'keys.25', name: 'Keyring', desc: 'Hold 25 root keys', test: s => s.keys >= 25 },
  { id: 'exploits.all', name: 'Full chain', desc: 'Own every exploit at once', test: s => EXPLOITS.every(x => s.exploits.includes(x.id)) },
  { id: 'recompile.1', name: 'Hello, world', desc: 'Recompile reality', test: s => s.recompiles >= 1 },
  { id: 'laws.10', name: 'Lawgiver', desc: 'Raise physical laws 10 levels in total', test: s => Object.values(s.laws).reduce((a, b) => a + b, 0) >= 10 },
  { id: 'relic.1', name: 'Curio', desc: 'Find a relic', test: s => Object.keys(s.relics).length >= 1 },
  { id: 'relic.10', name: 'Cabinet of curiosities', desc: 'Find 10 different relics', test: s => Object.keys(s.relics).length >= 10 },
  { id: 'relic.all', name: 'Museum of computing', desc: 'Find every relic', test: s => RELICS.every(r => s.relics[r.id]) },
  { id: 'relic.leg', name: 'Legend', desc: 'Find a legendary relic', test: s => RELICS.some(r => r.rarity >= 3 && s.relics[r.id]) },
  { id: 'relic.lv10', name: 'Polished', desc: 'Raise one relic to level 10', test: s => Object.values(s.relics).some(v => v >= 10) },
  { id: 'focus.max', name: 'Undivided attention', desc: 'Reach full focus', test: s => s.focus >= 0.999 },
  { id: 'flare.1', name: 'Solar weather', desc: 'Ride out a solar flare', test: s => s.flares >= 1 },
  { id: 'flare.25', name: 'Storm chaser', desc: 'Catch 25 flare fragments', test: s => s.frags >= 25 },
  { id: 'combo.100', name: 'Transcendent rhythm', desc: 'Reach a ×100 execution combo', test: s => s.bestCombo >= 100 },
  { id: 'streak.25', name: 'Iron discipline', desc: 'Build a 25-directive streak', test: s => s.bestStreak >= 25 },
  { id: 'rank.25', name: 'Living legend', desc: 'Reach engineer rank 25', test: s => s.rank >= 25 },
  { id: 'rank.50', name: 'Demiurge', desc: 'Reach engineer rank 50', test: s => s.rank >= 50 },
  { id: 'rank.75', name: 'Old as the hills', desc: 'Reach engineer rank 75', test: s => s.rank >= 75 },
  { id: 'all.1e120', name: 'Past the googol', desc: 'Compute 10¹²⁰ FLOP in total', test: s => s.ever >= 1e120 },
  { id: 'all.1e160', name: 'Unnamed numbers', desc: 'Compute 10¹⁶⁰ FLOP in total', test: s => s.ever >= 1e160 },
  { id: 'all.1e200', name: 'Two hundred zeros', desc: 'Compute 10²⁰⁰ FLOP in total', test: s => s.ever >= 1e200 },
  { id: 'all.1e300', name: 'Edge of the float', desc: 'Compute 10³⁰⁰ FLOP in total', test: s => s.ever >= 1e300 },
  { id: 'fork.1', name: 'Schism', desc: 'Fork the multiverse', test: s => s.forks >= 1 },
  { id: 'fork.10', name: 'Garden of forking paths', desc: 'Fork the multiverse ten times', test: s => s.forks >= 10 },
  { id: 'tl.100', name: 'Timeline hoarder', desc: 'Hold 100 timelines', test: s => s.timelines >= 100 },
  { id: 'branches.all', name: 'Every branch', desc: 'Own every branch at once', test: s => BRANCHES.every(b => s.branches.includes(b.id)) },
  { id: 'para.1', name: 'Self-consistent', desc: 'Resolve a paradox', test: s => s.paras.length >= 1 },
  { id: 'para.all', name: 'Consistent universe', desc: 'Resolve every paradox', test: s => PARADOXES.every(p => s.paras.includes(p.id)) },
  { id: 'apo.1', name: 'Become the substrate', desc: 'Reach apotheosis', test: s => s.apos >= 1 },
  { id: 'apo.5', name: 'Eternal return', desc: 'Reach apotheosis five times', test: s => s.apos >= 5 },
  { id: 'echo.10', name: 'Reverberation', desc: 'Raise echoes 10 levels in total', test: s => Object.values(s.echoes).reduce((a, b) => a + b, 0) >= 10 },
  { id: 'sup.1', name: 'Wavefunction collapse', desc: 'Collapse a superposition', test: s => s.sups >= 1 },
  { id: 'sup.50', name: 'Observer effect', desc: 'Collapse 50 superpositions', test: s => s.sups >= 50 },
  { id: 'relic.mythic', name: 'Mythmaker', desc: 'Find a mythic relic', test: s => RELICS.some(r => r.rarity >= 4 && s.relics[r.id]) },
  { id: 'relic.lv25', name: 'Heirloom', desc: 'Raise one relic to level 25', test: s => Object.values(s.relics).some(v => v >= 25) },
  { id: 'flare.250', name: 'Heliophile', desc: 'Catch 250 flare fragments', test: s => s.frags >= 250 },
  { id: 'keys.1k', name: 'Master key', desc: 'Hold 1,000 root keys', test: s => s.keys >= 1000 },
  { id: 'const.100', name: 'Fine-tuned', desc: 'Hold 100 constants', test: s => s.constants >= 100 },
  { id: 'theorems.choice', name: 'Choice made', desc: 'Prove the axiom of choice', test: s => s.theorems.includes('choice') },
  { id: 'job.diagonal', name: 'Not on the list', desc: 'Finish a diagonalisation', test: s => s.jobs.level.diagonal >= 1 },
];
export const ACH_BONUS = 0.01;

// Engineer rank: XP from directives, discoveries, achievements and prestige. Each rank adds output for good.
export const RANK_BONUS = 0.02;
export const xpNeed = rank => Math.floor(30 * (rank + 1) ** 1.4);
const TITLES = ['Intern', 'Junior technician', 'Technician', 'Process engineer', 'Senior engineer', 'Staff engineer', 'Principal engineer',
  'Distinguished engineer', 'Fab fellow', 'Chief architect', 'Director of silicon', 'Computronium sage', 'Substrate oracle', 'Demiurge',
  'Sysadmin of reality', 'Root of all roots', 'Author of physics', 'The first programmer', 'Weaver of timelines', 'Paradox resolver',
  'Cardinal of the infinite', 'The substrate itself'];
export const rankTitle = rank => TITLES[Math.min(TITLES.length - 1, Math.floor(rank / 3))];
// Momentum fills with play and empties when idle. Full momentum triggers overdrive.
export const MOMENTUM_BONUS = 0.5, OVERDRIVE = { mult: 3, secs: 20 };
export const COMBO_GAP = 450, COMBO_STEP = 0.04, COMBO_CAP = 50, CRIT_MULT = 8;

const NODES = ['180 nm', '130 nm', '90 nm', '65 nm', '45 nm', '32 nm', '22 nm', '14 nm', '10 nm', '7 nm', '5 nm', '3 nm', '2 nm',
  '14 Å', '10 Å', '7 Å', '5 Å', '3 Å', '2 Å', '1 Å'];
export const nodeName = i => i < NODES.length ? NODES[i] : `${+(100 * 0.5 ** (i - NODES.length + 1)).toPrecision(3)} pm`;
