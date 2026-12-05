// STUB of modules/CM2031/atlas.json, written by make_stub.mjs. Tags are Claude's stub filing, not stage-A output.
window.ATLAS = {
 "note": "STUB for the UI build (round4/atlas/make_stub.mjs). 13 real lexicon entries; every tag is hand-filed for the stub and provisional. Replace with modules/CM2031/atlas.json (stage A).",
 "built": "stub 2026-12-04",
 "stub": true,
 "fg": [
  {
   "id": "alkane",
   "name": "alkane",
   "short": "alkane",
   "ox": 0,
   "band": "CH",
   "smarts": "[CX4;!$(C[!#6;!#1])]"
  },
  {
   "id": "alkene",
   "name": "alkene",
   "short": "alkene",
   "ox": 1,
   "band": "pi",
   "smarts": "C=C"
  },
  {
   "id": "alcohol",
   "name": "alcohol",
   "short": "alcohol",
   "ox": 1,
   "band": "O",
   "smarts": "[CX4][OX2H]"
  },
  {
   "id": "epoxide",
   "name": "epoxide",
   "short": "epoxide",
   "ox": 1,
   "band": "O",
   "smarts": "C1OC1"
  },
  {
   "id": "aldehyde",
   "name": "aldehyde",
   "short": "aldehyde",
   "ox": 2,
   "band": "O",
   "smarts": "[CX3H1](=O)[#6]"
  },
  {
   "id": "ketone",
   "name": "ketone",
   "short": "ketone",
   "ox": 2,
   "band": "O",
   "smarts": "[#6][CX3](=O)[#6]"
  },
  {
   "id": "enone",
   "name": "α,β-unsaturated carbonyl",
   "short": "enone",
   "ox": 2,
   "band": "O",
   "smarts": "C=CC=O"
  },
  {
   "id": "acid",
   "name": "carboxylic acid",
   "short": "acid",
   "ox": 3,
   "band": "O",
   "smarts": "C(=O)[OH]"
  },
  {
   "id": "ester",
   "name": "ester",
   "short": "ester",
   "ox": 3,
   "band": "O",
   "smarts": "C(=O)O[#6]"
  },
  {
   "id": "azide",
   "name": "alkyl azide",
   "short": "azide",
   "ox": 1,
   "band": "N",
   "smarts": "CN=[N+]=[N-]"
  },
  {
   "id": "halide",
   "name": "alkyl halide",
   "short": "R–X",
   "ox": 1,
   "band": "X",
   "smarts": "[CX4][Cl,Br,I]"
  }
 ],
 "sources": [
  {
   "id": "lp",
   "name": "lone pair",
   "short": "n:"
  },
  {
   "id": "cnu",
   "name": "carbon Nu",
   "short": "C⁻"
  },
  {
   "id": "hm",
   "name": "hydride",
   "short": "H⁻"
  },
  {
   "id": "cc",
   "name": "alkene, alkyne",
   "short": "C=C"
  },
  {
   "id": "ar",
   "name": "arene",
   "short": "Ar"
  },
  {
   "id": "enolate",
   "name": "enol, enolate",
   "short": "enol"
  }
 ],
 "sinks": [
  {
   "id": "hp",
   "name": "H⁺",
   "short": "H⁺"
  },
  {
   "id": "clg",
   "name": "C–LG",
   "short": "C–LG"
  },
  {
   "id": "ep",
   "name": "E⁺",
   "short": "E⁺"
  },
  {
   "id": "co",
   "name": "C=O",
   "short": "C=O"
  },
  {
   "id": "colg",
   "name": "C=O + LG",
   "short": "CO–LG"
  },
  {
   "id": "enone",
   "name": "C=C–C=O",
   "short": "β-C"
  }
 ],
 "cats": [
  {
   "id": "acid",
   "name": "Acid–base"
  },
  {
   "id": "pinu",
   "name": "π nucleophiles"
  },
  {
   "id": "piel",
   "name": "π electrophiles"
  },
  {
   "id": "sigma",
   "name": "σ electrophiles"
  },
  {
   "id": "out",
   "name": "Outside the four"
  }
 ],
 "reagentClasses": [
  {
   "id": "hydride",
   "name": "Hydrides"
  },
  {
   "id": "oxidant",
   "name": "Oxidants"
  },
  {
   "id": "base",
   "name": "Bases"
  },
  {
   "id": "nu",
   "name": "Nucleophiles"
  },
  {
   "id": "om",
   "name": "Organometallics"
  },
  {
   "id": "ylide",
   "name": "Ylides"
  },
  {
   "id": "acidr",
   "name": "Acids"
  }
 ],
 "motifs": [
  {
   "id": "d12",
   "name": "1,2-dioxygenated",
   "short": "1,2-diO",
   "smarts": "[OX2]CC[OX2]",
   "disconnection": "C–C between the two O-bearing carbons: an acyl anion equivalent (umpolung)"
  },
  {
   "id": "d13",
   "name": "1,3-dioxygenated",
   "short": "1,3-diO",
   "smarts": "O~C~C~C~O",
   "disconnection": "aldol: enolate + carbonyl"
  },
  {
   "id": "d15",
   "name": "1,5-dicarbonyl",
   "short": "1,5-diC=O",
   "smarts": "O=CCCCC=O",
   "disconnection": "Michael: enolate + enone"
  },
  {
   "id": "hexenone",
   "name": "cyclohexenone",
   "short": "cyclohexenone",
   "smarts": "O=C1C=CCCC1",
   "disconnection": "Robinson: Michael, then intramolecular aldol"
  },
  {
   "id": "abunsat",
   "name": "α,β-unsaturated carbonyl",
   "short": "C=C–C=O",
   "smarts": "C=CC=O",
   "disconnection": "aldol condensation"
  },
  {
   "id": "alkeneco",
   "name": "alkene from C=O",
   "short": "C=C from C=O",
   "smarts": "C=C",
   "disconnection": "Wittig: ylide + carbonyl"
  }
 ],
 "reactions": [
  {
   "id": "sn2-inversion",
   "name": "SN2 with inversion",
   "family": "Nu → sp3 C–LG",
   "skill": "org.sn2",
   "cat": "sigma",
   "chunk": "CM2031/I1",
   "marks": 3.78,
   "from": [
    "halide"
   ],
   "to": [
    "azide"
   ],
   "dOx": 0,
   "cc": false,
   "source": "lp",
   "sink": "clg",
   "reagentClass": "nu",
   "motif": null,
   "items": [
    "lx-sn2-inversion-p",
    "lx-sn2-inversion-r"
   ],
   "ex": "C[C@H](Br)CC>>C[C@@H](N=[N+]=[N-])CC",
   "exReagent": "NaN3, DMF",
   "reactants": [
    "CC[C@H](C)Br"
   ],
   "products": [
    "CC[C@@H](C)N=[N+]=[N-]"
   ],
   "flags": [
    "stub"
   ],
   "provisional": [
    "from",
    "to",
    "dOx",
    "cc",
    "source",
    "sink",
    "cat",
    "reagentClass",
    "motif"
   ]
  },
  {
   "id": "nabh4",
   "name": "NaBH4",
   "family": "Reduction",
   "skill": "org.reduction",
   "cat": "piel",
   "chunk": "CM2031/I13",
   "marks": 3,
   "from": [
    "ketone"
   ],
   "to": [
    "alcohol"
   ],
   "dOx": -1,
   "cc": false,
   "source": "hm",
   "sink": "co",
   "reagentClass": "hydride",
   "motif": null,
   "items": [
    "lx-nabh4-p",
    "lx-nabh4-r"
   ],
   "ex": "CCOC(=O)CCC(C)=O>>CC1CCC(=O)O1",
   "exReagent": "NaBH4, MeOH",
   "reactants": [
    "CCOC(=O)CCC(C)=O"
   ],
   "products": [
    "CC1CCC(=O)O1"
   ],
   "flags": [
    "stub",
    "stub: the example product is a lactone (the new alcohol closes onto the ester); read here as ketone → alcohol"
   ],
   "provisional": [
    "from",
    "to",
    "dOx",
    "cc",
    "source",
    "sink",
    "cat",
    "reagentClass",
    "motif"
   ]
  },
  {
   "id": "lialh4-acid-ester",
   "name": "LiAlH4 on acid and ester",
   "family": "Reduction",
   "skill": "org.reduction",
   "cat": "piel",
   "chunk": "CM2031/I13",
   "marks": 3,
   "from": [
    "acid",
    "ester"
   ],
   "to": [
    "alcohol"
   ],
   "dOx": -2,
   "cc": false,
   "source": "hm",
   "sink": "colg",
   "reagentClass": "hydride",
   "motif": null,
   "items": [
    "lx-lialh4-acid-ester-p",
    "lx-lialh4-acid-ester-r"
   ],
   "ex": "OC(=O)CCCC(=O)OC>>OCCCCCO",
   "exReagent": "LiAlH4; H3O+",
   "reactants": [
    "COC(=O)CCCC(=O)O"
   ],
   "products": [
    "OCCCCCO"
   ],
   "flags": [
    "stub"
   ],
   "provisional": [
    "from",
    "to",
    "dOx",
    "cc",
    "source",
    "sink",
    "cat",
    "reagentClass",
    "motif"
   ]
  },
  {
   "id": "pcc-pdc-dry",
   "name": "PCC or PDC, dry: aldehyde",
   "family": "Oxidation",
   "skill": "org.oxidation",
   "cat": "out",
   "chunk": "CM2031/I14",
   "marks": 3.64,
   "from": [
    "alcohol"
   ],
   "to": [
    "aldehyde"
   ],
   "dOx": 1,
   "cc": false,
   "source": null,
   "sink": null,
   "reagentClass": "oxidant",
   "motif": null,
   "items": [
    "lx-pcc-pdc-dry-p",
    "lx-pcc-pdc-dry-r"
   ],
   "ex": "OCCc1ccccc1>>O=CCc1ccccc1",
   "exReagent": "PCC, CH2Cl2",
   "reactants": [
    "OCCc1ccccc1"
   ],
   "products": [
    "O=CCc1ccccc1"
   ],
   "flags": [
    "stub"
   ],
   "provisional": [
    "from",
    "to",
    "dOx",
    "cc",
    "source",
    "sink",
    "cat",
    "reagentClass",
    "motif"
   ]
  },
  {
   "id": "pinnick",
   "name": "Pinnick oxidation",
   "family": "Oxidation",
   "skill": "org.oxidation",
   "cat": "out",
   "chunk": "CM2031/I14",
   "marks": 3.64,
   "from": [
    "aldehyde"
   ],
   "to": [
    "acid"
   ],
   "dOx": 1,
   "cc": false,
   "source": null,
   "sink": null,
   "reagentClass": "oxidant",
   "motif": null,
   "items": [
    "lx-pinnick-p",
    "lx-pinnick-r"
   ],
   "ex": "O=C/C=C/c1ccccc1>>OC(=O)/C=C/c1ccccc1",
   "exReagent": "NaClO2, NaH2PO4",
   "reactants": [
    "O=C/C=C/c1ccccc1"
   ],
   "products": [
    "O=C(O)/C=C/c1ccccc1"
   ],
   "flags": [
    "stub"
   ],
   "provisional": [
    "from",
    "to",
    "dOx",
    "cc",
    "source",
    "sink",
    "cat",
    "reagentClass",
    "motif"
   ]
  },
  {
   "id": "grignard-carbonyl",
   "name": "Grignard + aldehyde or ketone",
   "family": "Nu → C=O",
   "skill": "org.organometallic",
   "cat": "piel",
   "chunk": "CM2031/Q2",
   "marks": 1.56,
   "from": [
    "aldehyde"
   ],
   "to": [
    "alcohol"
   ],
   "dOx": -1,
   "cc": true,
   "source": "cnu",
   "sink": "co",
   "reagentClass": "om",
   "motif": null,
   "items": [
    "lx-grignard-carbonyl-p",
    "lx-grignard-carbonyl-r"
   ],
   "ex": "CCC[Mg]Br.CC=O>>CCCC(C)O",
   "exReagent": "Et2O; H3O+",
   "reactants": [
    "CC[CH2][Mg][Br]",
    "CC=O"
   ],
   "products": [
    "CCCC(C)O"
   ],
   "flags": [
    "stub"
   ],
   "provisional": [
    "from",
    "to",
    "dOx",
    "cc",
    "source",
    "sink",
    "cat",
    "reagentClass",
    "motif"
   ]
  },
  {
   "id": "aldol",
   "name": "Aldol reaction",
   "family": "Enolates",
   "skill": "org.aldol-claisen",
   "cat": "pinu",
   "chunk": "CM2031/Q7",
   "marks": 4.29,
   "from": [
    "aldehyde"
   ],
   "to": [
    "enone"
   ],
   "dOx": 0,
   "cc": true,
   "source": "enolate",
   "sink": "co",
   "reagentClass": "base",
   "motif": "abunsat",
   "items": [
    "lx-aldol-p",
    "lx-aldol-r"
   ],
   "ex": "CC=O.CC=O>>CC=CC=O",
   "exReagent": "NaOH, heat",
   "reactants": [
    "CC=O",
    "CC=O"
   ],
   "products": [
    "CC=CC=O"
   ],
   "flags": [
    "stub"
   ],
   "provisional": [
    "from",
    "to",
    "dOx",
    "cc",
    "source",
    "sink",
    "cat",
    "reagentClass",
    "motif"
   ]
  },
  {
   "id": "michael",
   "name": "Michael addition",
   "family": "Nu → C=C–C=O",
   "skill": "org.michael-robinson",
   "cat": "piel",
   "chunk": "CM2031/Q8",
   "marks": 5,
   "from": [
    "enone",
    "ester"
   ],
   "to": [
    "ketone",
    "ester"
   ],
   "dOx": 0,
   "cc": true,
   "source": "enolate",
   "sink": "enone",
   "reagentClass": "base",
   "motif": "d15",
   "items": [
    "lx-michael-p",
    "lx-michael-r"
   ],
   "ex": "O=C1C=CCCC1.CCOC(=O)CC(=O)OCC>>CCOC(=O)C(C1CCCC(=O)C1)C(=O)OCC",
   "exReagent": "NaOEt, EtOH",
   "reactants": [
    "O=C1C=CCCC1",
    "CCOC(=O)CC(=O)OCC"
   ],
   "products": [
    "CCOC(=O)C(C(=O)OCC)C1CCCC(=O)C1"
   ],
   "flags": [
    "stub"
   ],
   "provisional": [
    "from",
    "to",
    "dOx",
    "cc",
    "source",
    "sink",
    "cat",
    "reagentClass",
    "motif"
   ]
  },
  {
   "id": "robinson",
   "name": "Robinson annulation",
   "family": "Nu → C=C–C=O",
   "skill": "org.michael-robinson",
   "cat": "piel",
   "chunk": "CM2031/Q8",
   "marks": 5,
   "from": [
    "ketone",
    "enone"
   ],
   "to": [
    "enone"
   ],
   "dOx": 0,
   "cc": true,
   "source": "enolate",
   "sink": "enone",
   "reagentClass": "base",
   "motif": "hexenone",
   "items": [
    "lx-robinson-p",
    "lx-robinson-r"
   ],
   "ex": "O=C1CCCCC1.C=CC(C)=O>>O=C1CCC2CCCCC2=C1",
   "exReagent": "NaOEt, EtOH, heat",
   "reactants": [
    "O=C1CCCCC1",
    "C=CC(C)=O"
   ],
   "products": [
    "O=C1C=C2CCCCC2CC1"
   ],
   "flags": [
    "stub"
   ],
   "provisional": [
    "from",
    "to",
    "dOx",
    "cc",
    "source",
    "sink",
    "cat",
    "reagentClass",
    "motif"
   ]
  },
  {
   "id": "wittig",
   "name": "Wittig reaction",
   "family": "Nu → C=O",
   "skill": "org.carbonyl-misc",
   "cat": "piel",
   "chunk": "CM2031/Q4",
   "marks": 5.87,
   "from": [
    "ketone"
   ],
   "to": [
    "alkene"
   ],
   "dOx": -1,
   "cc": true,
   "source": "cnu",
   "sink": "co",
   "reagentClass": "ylide",
   "motif": "alkeneco",
   "items": [
    "lx-wittig-p",
    "lx-wittig-r"
   ],
   "ex": "O=C1CCCCC1.C=P(c1ccccc1)(c1ccccc1)c1ccccc1>>C=C1CCCCC1",
   "exReagent": "Ph3P=CH2",
   "reactants": [
    "O=C1CCCCC1",
    "C=P(c1ccccc1)(c1ccccc1)c1ccccc1"
   ],
   "products": [
    "C=C1CCCCC1"
   ],
   "flags": [
    "stub"
   ],
   "provisional": [
    "from",
    "to",
    "dOx",
    "cc",
    "source",
    "sink",
    "cat",
    "reagentClass",
    "motif"
   ]
  },
  {
   "id": "epoxidation",
   "name": "mCPBA epoxidation",
   "family": "E⁺ → π",
   "skill": "org.epoxidation",
   "cat": "pinu",
   "chunk": "CM2031/I11",
   "marks": 2,
   "from": [
    "alkene"
   ],
   "to": [
    "epoxide"
   ],
   "dOx": 1,
   "cc": false,
   "source": "cc",
   "sink": "ep",
   "reagentClass": "oxidant",
   "motif": null,
   "items": [
    "lx-epoxidation-p",
    "lx-epoxidation-r"
   ],
   "ex": "CC1=CCC(CC1)C(C)=C>>CC12OC1CC(CC2)C(C)=C",
   "exReagent": "mCPBA (1 equiv)",
   "reactants": [
    "C=C(C)C1CC=C(C)CC1"
   ],
   "products": [
    "C=C(C)C1CCC2(C)OC2C1"
   ],
   "flags": [
    "stub",
    "stub: the oxidation level of an alkene is ambiguous per carbon; +1 here"
   ],
   "provisional": [
    "from",
    "to",
    "dOx",
    "cc",
    "source",
    "sink",
    "cat",
    "reagentClass",
    "motif"
   ]
  },
  {
   "id": "kinetic-enolate",
   "name": "Kinetic enolate (LDA)",
   "family": "Enolates",
   "skill": "org.enolate-alkylation",
   "cat": "pinu",
   "chunk": "CM2031/Q6",
   "marks": 3.13,
   "from": [
    "ketone"
   ],
   "to": [
    "ketone"
   ],
   "dOx": 0,
   "cc": true,
   "source": "enolate",
   "sink": "clg",
   "reagentClass": "base",
   "motif": null,
   "items": [
    "lx-kinetic-enolate-p",
    "lx-kinetic-enolate-r"
   ],
   "ex": "CC1CCCCC1=O.CI>>CC1CCCC(C)C1=O",
   "exReagent": "LDA, −78 °C; MeI",
   "reactants": [
    "CC1CCCCC1=O",
    "CI"
   ],
   "products": [
    "CC1CCCC(C)C1=O"
   ],
   "flags": [
    "stub"
   ],
   "provisional": [
    "from",
    "to",
    "dOx",
    "cc",
    "source",
    "sink",
    "cat",
    "reagentClass",
    "motif"
   ]
  },
  {
   "id": "hydride-ladder",
   "name": "Which hydride reduces what",
   "family": "Explain",
   "skill": "org.carbonyl-reactivity",
   "cat": "piel",
   "chunk": "CM2031/Q3",
   "marks": 4,
   "from": [],
   "to": [],
   "dOx": null,
   "cc": null,
   "source": "hm",
   "sink": "co",
   "reagentClass": "hydride",
   "motif": null,
   "items": [
    "lx-hydride-ladder-x"
   ],
   "ex": null,
   "exReagent": null,
   "reactants": [],
   "products": [],
   "flags": [
    "stub"
   ],
   "provisional": [
    "from",
    "to",
    "dOx",
    "cc",
    "source",
    "sink",
    "cat",
    "reagentClass",
    "motif"
   ]
  }
 ]
};
