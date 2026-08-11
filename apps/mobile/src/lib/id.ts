/**
 * Geração de IDs únicos para entidades locais (SQLite).
 * Combina timestamp em base36 com um sufixo aleatório — suficiente para
 * unicidade local sem depender de libs externas.
 */
export function generateId(): string {
  const time = Date.now().toString(36);
  const rand = Math.random().toString(36).slice(2, 10);
  return `${time}-${rand}`;
}
