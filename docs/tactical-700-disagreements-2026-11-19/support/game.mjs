const TEAMS = ['white', 'black'];
const other = team => team === 'white' ? 'black' : 'white';
const clone = structuredClone;

export function applyAction(rules,state,action){
  if(action.type==='cornerTaker') return rules.selectCornerTaker(state,action.pieceId);
  if(action.type==='kick') return rules.applyKick(state,action.x,action.y,{passRun:!!action.passRun,disguise:!!action.disguise});
  if(action.type==='move') return rules.applyMove(state,action.pieceId,action.x,action.y,{freePawn:!!action.freePawn});
  return rules.skipMove(state);
}

export function publicDecisionState(state) {
  const visible = clone(state);
  visible.randomState = 0;
  return visible;
}

export function checkIntegrity(rules, state, previous = null) {
  const phases = ['kickoff', 'attackMove', 'defendMove', 'kick', 'keeperRelease', 'keeperReact', 'passRun', 'cornerSelect', 'finished'];
  if (!phases.includes(state.phase)) throw new Error('Unknown game phase');
  const pieces = state.pieces, sentOff = state.sentOff || [], discipline = state.discipline || {};
  if (!Array.isArray(pieces) || !Array.isArray(sentOff) || pieces.length + sentOff.length !== 22) throw new Error('Roster must retain all 22 original players');
  const all = [...pieces, ...sentOff], ids = new Set(all.map(piece => piece?.id));
  if (ids.size !== 22 || all.some(piece => !piece || !/^(white|black)-(K|Q|R[12]|B[12]|N[12]|P[123])$/.test(piece.id)
    || !piece.id.startsWith(`${piece.team}-`) || !['K', 'Q', 'R', 'B', 'N', 'P'].includes(piece.type))) throw new Error('Invalid player identities');
  if (new Set(pieces.map(piece => `${piece.x},${piece.y}`)).size !== pieces.length
    || pieces.some(piece => !Number.isInteger(piece.x) || !Number.isInteger(piece.y) || piece.x < 0 || piece.x >= rules.BOARD_WIDTH
      || piece.y < 0 || piece.y >= rules.BOARD_HEIGHT || !rules.canOccupySquare(piece, piece.x, piece.y))) throw new Error('Illegal board occupancy');
  const dismissed = new Set(sentOff.map(piece => piece.id));
  for (const [id, card] of Object.entries(discipline)) {
    if (!ids.has(id) || !Number.isInteger(card.yellowCards) || card.yellowCards < 0 || card.yellowCards > 2
      || typeof card.redCard !== 'boolean' || card.redCard !== dismissed.has(id) || card.yellowCards === 2 && !card.redCard) throw new Error('Invalid card ledger');
  }
  if (sentOff.some(piece => !discipline[piece.id]?.redCard)) throw new Error('Dismissed player lacks red card');
  if (previous) {
    if ((previous.sentOff || []).some(piece => !dismissed.has(piece.id))) throw new Error('Dismissed player returned');
    for (const [id, card] of Object.entries(previous.discipline || {})) {
      if ((discipline[id]?.yellowCards || 0) < card.yellowCards || card.redCard && !discipline[id]?.redCard) throw new Error('Card ledger regressed');
    }
  }
  const short = TEAMS.filter(team => pieces.filter(piece => piece.team === team).length < (rules.FOUL_RULE?.minimumPlayers || 7));
  if (short.length ? state.phase !== 'finished' || short.length !== 1 || state.finishReason !== 'forfeit' || state.winner !== other(short[0])
    : TEAMS.some(team => pieces.filter(piece => piece.team === team && piece.type === 'K').length !== 1)) throw new Error('Invalid goalkeeper or forfeit');
  const carrier = pieces.find(piece => piece.id === state.ball?.carrierId);
  if (state.ball?.carrierId && !carrier || carrier && (carrier.x !== state.ball.x || carrier.y !== state.ball.y || carrier.team !== state.attack)) throw new Error('Ball/carrier mismatch');
  if (!TEAMS.includes(state.attack) || TEAMS.some(team => !Number.isInteger(state.score?.[team]) || state.score[team] < 0)) throw new Error('Invalid attack or score');
  if (state.phase === 'keeperReact' && !state.pendingShot) throw new Error('Keeper reaction lacks shot');
  if (state.phase === 'passRun' && (!state.passRun || !pieces.some(piece => piece.id === state.passRun.pieceId && piece.team === state.attack && piece.id !== carrier?.id))) throw new Error('Invalid pass-run metadata');
  return true;
}

export function validateAction(rules, state, action) {
  if (!action || typeof action !== 'object') throw new Error('Policy returned no action');
  if (action.type === 'kick') {
    if (!rules.legalKicks(state).some(kick => kick.x === action.x && kick.y === action.y)) throw new Error('Illegal policy kick');
    if (action.disguise && (!rules.disguisedShotTargets || rules.disguisedShotTargets(state).length !== 2)) throw new Error('Illegal disguised shot');
  } else if (action.type === 'move') {
    if (!rules.legalMoves(state, action.pieceId, {freePawn: !!action.freePawn}).some(move => move.x === action.x && move.y === action.y)) throw new Error('Illegal policy move');
  } else if (action.type === 'cornerTaker') {
    if (state.phase !== 'cornerSelect' || !rules.cornerTakers(state).some(piece => piece.id === action.pieceId)) throw new Error('Illegal corner taker');
  } else if (action.type !== 'skip' || !(['attackMove', 'defendMove', 'keeperReact', 'passRun', 'finished'].includes(state.phase)
    || ['kick', 'keeperRelease'].includes(state.phase) && !state.ball.carrierId)) throw new Error('Illegal policy skip');
  return true;
}
