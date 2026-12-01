export function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length !== b.length || a.length === 0) throw new Error('Несовместимые эмбеддинги')
  let dot = 0, normA = 0, normB = 0
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i]
    normA += a[i] * a[i]
    normB += b[i] * b[i]
  }
  return normA && normB ? dot / Math.sqrt(normA * normB) : 0
}

export interface RankedMatch { id: number; cosine: number; score: number }

export function rankCurrentPage(
  pageIds: number[], imageVector: number[], textVectors: Record<number, number[]>, threshold: number, topK: number,
): RankedMatch[] {
  return pageIds.flatMap((id) => {
    const vector = textVectors[id]
    if (!vector) return []
    const cosine = cosineSimilarity(imageVector, vector)
    const score = (cosine + 1) / 2
    return cosine > 0.02 && score >= threshold ? [{ id, cosine, score }] : []
  }).sort((a, b) => b.score - a.score).slice(0, topK)
}
