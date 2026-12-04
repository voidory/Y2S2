// Frozen table layout for the "Table" prototype. Hand-set once: positions are memory places, so nothing at
// run time moves a family because of progress, selection or marks. Change it only on purpose.
//
// Each table row (a source, or a CM2041 area) is split into lanes so that several families can share a cell.
// lanes: [wide px heights], [narrow px heights]. Column widths are fr proportions: [wide, narrow].
// A segment is one rectangle on the grid: a = [rowFrom, laneFrom, rowTo, laneTo, colFrom, colTo].
// marks (multi-cell segments only): [laneOffset, colOffset, 'row:col'] = where that cell's reactions are ticked.
window.LAYOUT = {
  cm2031: {
    cols: { H: [160, 44], LG: [220, 52], E: [170, 44], CO: [200, 46], COLG: [150, 44], BC: [170, 44], ARLG: [110, 40] },
    rows: {
      n:  [[28, 28, 28, 28, 28], [24, 24, 24, 24, 24]],
      C:  [[40, 22], [30, 14]],
      Hm: [[30], [28]],
      pi: [[28, 28], [24, 24]],
      ar: [[30], [32]],
      en: [[40, 24], [30, 14]],
    },
    segs: [
      { u: 'q1',    a: ['n', 0, 'n', 2, 'H', 'H'] },
      { u: 'elim',  a: ['n', 3, 'n', 3, 'H', 'LG'] },
      { u: 'sn1',   a: ['n', 0, 'n', 0, 'LG', 'LG'] },
      { u: 'sni',   a: ['n', 1, 'n', 1, 'LG', 'LG'] },
      { u: 'epop',  a: ['n', 2, 'n', 2, 'LG', 'LG'] },
      { u: 'sn2',   a: ['n', 4, 'C', 1, 'LG', 'LG'], marks: [[0, 0, 'n:LG', 'inline'], [2, 0, 'C:LG']] },
      { u: 'pg',    a: ['n', 0, 'n', 1, 'CO', 'CO'] },
      { u: 'snar',  a: ['n', 0, 'n', 1, 'ARLG', 'ARLG'] },
      { u: 'conj',  a: ['n', 0, 'en', 1, 'BC', 'BC'], marks: [[1, 0, 'n:BC'], [6, 0, 'C:BC'], [12, 0, 'en:BC']] },
      { u: 'nuco',  a: ['C', 0, 'Hm', 0, 'CO', 'COLG'], marks: [[1, 0, 'C:CO'], [1, 1, 'C:COLG'], [2, 0, 'Hm:CO'], [2, 1, 'Hm:COLG']] },
      { u: 'epi',   a: ['pi', 0, 'pi', 0, 'E', 'E'] },
      { u: 'epox',  a: ['pi', 1, 'pi', 1, 'E', 'E'] },
      { u: 'sear',  a: ['ar', 0, 'ar', 0, 'E', 'E'] },
      { u: 'taut',  a: ['en', 0, 'en', 1, 'H', 'H'] },
      { u: 'enol',  a: ['en', 0, 'en', 1, 'LG', 'E'], marks: [[1, 0, 'en:LG'], [1, 1, 'en:E']] },
      { u: 'aldol', a: ['en', 0, 'en', 1, 'CO', 'CO'] },
      { u: 'coreact', a: ['*', 0, '*', 0, 'CO', 'COLG'] }, // the property lane under the column heads
    ],
  },
  cm2041: {
    cols: { recall: [120, 52], explanation: [190, 56], computation: [230, 64], data: [160, 52], derivation: [260, 64], transfer: [130, 52] },
    rows: {
      T: [[46, 46, 46], [30, 30, 30]],
      K: [[46, 46, 46, 46], [30, 30, 30, 30]],
      S: [[48], [30]],
    },
    segs: [
      { u: 'T1', a: ['T', 0, 'T', 0, 'computation', 'computation'] },
      { u: 'T2', a: ['T', 1, 'T', 1, 'computation', 'computation'] },
      { u: 'T4', a: ['T', 2, 'T', 2, 'computation', 'computation'] },
      { u: 'T3', a: ['T', 0, 'T', 1, 'derivation', 'derivation'] },
      { u: 'T6', a: ['T', 0, 'T', 1, 'explanation', 'explanation'] },
      { u: 'T5', a: ['T', 0, 'T', 1, 'transfer', 'transfer'] },
      { u: 'K1', a: ['K', 0, 'K', 0, 'computation', 'computation'] },
      { u: 'K3', a: ['K', 1, 'K', 1, 'computation', 'computation'] },
      { u: 'K2', a: ['K', 0, 'K', 1, 'data', 'data'] },
      { u: 'K4', a: ['K', 0, 'K', 0, 'derivation', 'derivation'] },
      { u: 'K5', a: ['K', 1, 'K', 1, 'derivation', 'derivation'] },
      { u: 'K6', a: ['K', 2, 'K', 2, 'derivation', 'derivation'] },
      { u: 'K7', a: ['K', 3, 'K', 3, 'derivation', 'derivation'] },
      { u: 'S1', a: ['S', 0, 'S', 0, 'computation', 'computation'] },
      { u: 'S2', a: ['S', 0, 'S', 0, 'derivation', 'derivation'] },
      { u: 'S3', a: ['S', 0, 'S', 0, 'explanation', 'explanation'] },
      { u: 'S4', a: ['S', 0, 'S', 0, 'recall', 'recall'] },
    ],
  },
};
