/* Electron source and sink of each CM2031 family: CLAUDE'S PROVISIONAL FILING. Check it before relying on it.
   Read only from each family's `arrow` text in round2/data.js (and its category's arrow where the family's own text
   does not name an end). No reactions, reagents or numbers are added here.
   - basis 'own'      : the end is named in the family's own arrow text (sometimes renamed to the shared node; see `read`).
   - basis 'category' : the family's own text does not give this end, so it is taken from its category's arrow. Drawn dashed.
   - an end of null   : neither text gives it. No ribbon is drawn on that side.
   `kind` on a node is the usual textbook grouping of donors (n = lone pair, π, σ) and acceptors (empty / π* / σ*);
   it is also provisional and is used only to order the navigator's groups.
   CM2041 has no electron flow. Its "sources" are its areas and its "sinks" are each chunk's `kind` from DATA; nothing is added. */
window.TAGS = {
  note: "Source and sink of each family: Claude's provisional filing, read from the family's arrow text.",
  cm2031: {
    srcHead: 'Electron source', midHead: 'Family', snkHead: 'Electron sink',
    sources: [
      { id: 'lp', name: 'lone pair', kind: 'n' },
      { id: 'nu', name: 'Nu', kind: 'n' },
      { id: 'roh', name: 'ROH', kind: 'n' },
      { id: 'base', name: 'base', kind: 'n' },
      { id: 'hm', name: 'H⁻', kind: 'σ' },
      { id: 'cc', name: 'C=C, C≡C', kind: 'π' },
      { id: 'ar', name: 'arene π', kind: 'π' },
      { id: 'enolate', name: 'enolate', kind: 'π' },
      { id: 'enol', name: 'enol', kind: 'π' },
    ],
    sinks: [
      { id: 'hp', name: 'H⁺', kind: 'empty' },
      { id: 'ep', name: 'E⁺', kind: 'empty' },
      { id: 'co', name: 'C=O', kind: 'π*' },
      { id: 'enone', name: 'C=C–C=O', kind: 'π*' },
      { id: 'arlg', name: 'electron-poor arene', kind: 'π*' },
      { id: 'clg', name: 'C–LG', kind: 'σ*' },
      { id: 'hc', name: 'H–C', kind: 'σ*' },
      { id: 'cox', name: 'strained C–O', kind: 'σ*' },
      { id: 's', name: 'S', kind: 'σ*' },
    ],
    fam: {
      q1: { src: [{ id: 'lp', basis: 'own' }], snk: { id: 'hp', basis: 'own' } },
      epi: { src: [{ id: 'cc', basis: 'own' }], snk: { id: 'ep', basis: 'own' } },
      sear: { src: [{ id: 'ar', basis: 'own' }], snk: { id: 'ep', basis: 'own' } },
      enol: { src: [{ id: 'enolate', basis: 'own' }], snk: { id: 'ep', basis: 'own' } },
      epox: { src: [{ id: 'cc', basis: 'own' }], snk: { id: 'ep', basis: 'own' }, read: 'Its text says "O (peracid)": the peracid O is filed under E⁺.' },
      taut: { src: [{ id: 'enol', basis: 'own' }], snk: { id: 'ep', basis: 'category' }, read: 'Its text, "enol ⇌ keto", is an equilibrium, not one source and sink. The sink is the category’s E⁺.' },
      aldol: { src: [{ id: 'enolate', basis: 'own' }], snk: { id: 'co', basis: 'own' }, read: 'Filed under π nucleophiles, but its sink is a C=O: it joins the π-electrophile bundle on the right.' },
      nuco: { src: [{ id: 'nu', basis: 'own' }, { id: 'hm', basis: 'own' }], snk: { id: 'co', basis: 'own' }, read: 'Two sources (Nu, H⁻). Its marks are split evenly between them: the data does not say how they divide.' },
      conj: { src: [{ id: 'nu', basis: 'own' }], snk: { id: 'enone', basis: 'own' }, read: 'Its text says "β-carbon": filed under C=C–C=O, as in its category’s arrow.' },
      coreact: { src: [], snk: { id: 'co', basis: 'own' }, read: 'About the sink only ("which C=O is most electrophilic"), so it has no source.' },
      pg: { src: [{ id: 'roh', basis: 'own' }], snk: { id: 'co', basis: 'own' } },
      snar: { src: [{ id: 'nu', basis: 'own' }], snk: { id: 'arlg', basis: 'own' } },
      sn2: { src: [{ id: 'nu', basis: 'own' }], snk: { id: 'clg', basis: 'own' } },
      sn1: { src: [], snk: { id: 'clg', basis: 'own' }, read: '"C–LG ionises first": the first arrow starts in the C–LG bond itself, so no outside source is drawn.' },
      sni: { src: [{ id: 'roh', basis: 'own' }], snk: { id: 's', basis: 'own' }, read: 'Its text: "ROH → S, then C–Cl". Only the first sink, S, is drawn.' },
      elim: { src: [{ id: 'base', basis: 'own' }], snk: { id: 'hc', basis: 'own' }, read: 'Its text: "base → H–C, C–LG breaks". The base’s sink is the H–C; the C–LG breaking is not drawn.' },
      epop: { src: [{ id: 'nu', basis: 'own' }], snk: { id: 'cox', basis: 'own' } },
    },
    // Category "out" (Outside the four) gets no ribbons: its own blurb says it is not one pair moving from a source to a sink.
    off: 'out',
  },
  cm2041: {
    srcHead: 'Area', midHead: 'Chunk', snkHead: 'Kind of question',
  },
};
