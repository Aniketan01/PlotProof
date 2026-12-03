/**
 * Fuzzy name matching with Levenshtein distance + initial/token-aware scoring.
 * Handles variations like "Ramesh K." vs "Ramesh Kumar".
 */

function normalizeName(str) {
  return String(str || '')
    .toLowerCase()
    .replace(/[^a-z0-9\u0900-\u097f\u0c80-\u0cff\s]/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function levenshteinDistance(a, b) {
  const s1 = a;
  const s2 = b;
  const m = s1.length;
  const n = s2.length;
  if (m === 0) return n;
  if (n === 0) return m;

  const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = s1[i - 1] === s2[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost
      );
    }
  }
  return dp[m][n];
}

function charSimilarity(a, b) {
  if (!a && !b) return 100;
  if (!a || !b) return 0;
  const maxLen = Math.max(a.length, b.length);
  const dist = levenshteinDistance(a, b);
  return Math.round(((maxLen - dist) / maxLen) * 100);
}

function tokenInitialScore(tokensA, tokensB) {
  if (!tokensA.length || !tokensB.length) return 0;
  const [shorter, longer] = tokensA.length <= tokensB.length ? [tokensA, tokensB] : [tokensB, tokensA];
  const used = new Set();
  let total = 0;

  for (const tok of shorter) {
    let best = 0;
    let bestIdx = -1;
    for (let j = 0; j < longer.length; j++) {
      if (used.has(j)) continue;
      const target = longer[j];
      let sim = charSimilarity(tok, target);
      // Initial match: e.g. "k" matches "kumar"
      if (tok.length === 1 && target.startsWith(tok)) {
        sim = Math.max(sim, 85);
      } else if (target.length === 1 && tok.startsWith(target)) {
        sim = Math.max(sim, 85);
      }
      if (sim > best) {
        best = sim;
        bestIdx = j;
      }
    }
    if (bestIdx !== -1) used.add(bestIdx);
    total += best;
  }

  // Slight penalty for extra unmatched tokens so "Ramesh K." vs "Ramesh Kumar" is ~88 instead of 100
  const avg = total / shorter.length;
  const lengthDiffPenalty = (longer.length - shorter.length) * 4;
  return Math.max(0, Math.round(avg - lengthDiffPenalty));
}

export function fuzzyMatchName(nameA, nameB, threshold = Number(process.env.FUZZY_MATCH_THRESHOLD || 75)) {
  const normA = normalizeName(nameA);
  const normB = normalizeName(nameB);

  if (!normA || !normB) {
    return { score: 0, matched: false, threshold, method: 'empty' };
  }
  if (normA === normB) {
    return { score: 100, matched: true, threshold, method: 'exact' };
  }

  const rawSim = charSimilarity(normA, normB);
  const tokensA = normA.split(' ').filter(Boolean);
  const tokensB = normB.split(' ').filter(Boolean);
  const sortedSim = charSimilarity([...tokensA].sort().join(' '), [...tokensB].sort().join(' '));
  const initialSim = tokenInitialScore(tokensA, tokensB);

  const score = Math.max(rawSim, sortedSim, initialSim);
  return {
    score,
    matched: score >= threshold,
    threshold,
    method: score === rawSim ? 'levenshtein' : score === sortedSim ? 'token_sort' : 'token_initial'
  };
}
