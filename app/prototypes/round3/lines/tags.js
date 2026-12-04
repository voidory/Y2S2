/* Lines: extra tags for the transit-map structure.
   CLAUDE'S PROVISIONAL FILING. Nothing here is from the course or a mark scheme; check it before relying on it.
   - LINE_ORDER: the order of the stations (families or chunks) along each line. DATA gives families in an
     arbitrary order; a line needs a direction. The reason for each order is in LINE_WHY.
   - Interchanges are NOT tagged here: they are read at run time from DATA (an entry whose `accept` names a
     second category becomes a ring on that category's line). This file only names where each ring sits.
   No reactions, reagents or numbers are added. */
window.TAGS = {
  note: "Claude's provisional filing: station order along each line, and why. Interchanges come from DATA's `accept`.",
  LINE_ORDER: {
    cm2031: {
      acid: ['q1'],
      // arenes and alkenes first, enols and enolates last: the line ends where the enolate's chemistry
      // crosses into π electrophiles (haloform is also accepted there).
      pinu: ['sear', 'epi', 'epox', 'taut', 'aldol', 'enol'],
      // from the C=O outwards: direct addition, which C=O reacts, the acetal that hides it,
      // addition one carbon further (β), addition to an electron-poor arene.
      piel: ['nuco', 'coreact', 'pg', 'conj', 'snar'],
      // from concerted backside attack to ionisation and loss of H: epoxide opening (strained SN2), SN2,
      // SNi, SN1, elimination. The cation end meets diazonium chemistry (Balz–Schiemann is SN1-like).
      sigma: ['epop', 'sn2', 'sni', 'sn1', 'elim'],
      // synthesis (uses everything) at the head, then redox, one-electron, metal, and the arene stations,
      // ending at diazonium salts, which touch three lines.
      out: ['syn', 'red', 'ox', 'rad', 'om', 'arom', 'bz', 'diaz'],
    },
    cm2041: { T: ['T1', 'T2', 'T3', 'T4', 'T5', 'T6'], K: ['K1', 'K2', 'K3', 'K4', 'K5', 'K6', 'K7'], S: ['S1', 'S2', 'S3', 'S4'] },
  },
  LINE_WHY: {
    acid: 'One station: the pattern under every other line. No entry is cross-filed to or from it yet, so it has no interchange.',
    pinu: 'Arenes and alkenes first, enols and enolates last; the line ends next to π electrophiles.',
    piel: 'From the C=O outwards: direct addition, reactivity, acetals, the β-carbon, the electron-poor arene.',
    sigma: 'From concerted attack (epoxide opening, SN2, SNi) to ionisation (SN1) and elimination.',
    out: 'Synthesis at the head, then redox, radicals, metals, and the arene stations ending at diazonium salts.',
    T: 'Course order (T1–T6).', K: 'Course order (K1–K7).', S: 'Course order (S1–S4).',
  },
};
