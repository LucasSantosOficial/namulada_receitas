/**
 * Abertura do banco SQLite local (offline-first) via expo-sqlite.
 *
 * Optamos por expo-sqlite "puro" (openDatabaseSync) em vez de Drizzle: o schema
 * é pequeno e estável, e o controle direto de SQL mantém o build simples.
 *
 * Migrations são versionadas via `PRAGMA user_version`: o CREATE TABLE cobre
 * bancos novos, e cada migração aplica ALTER TABLE de forma incremental para
 * atualizar bancos já existentes (CREATE TABLE IF NOT EXISTS sozinho NÃO cria
 * colunas novas em tabelas pré-existentes).
 *
 * `ingredients` e `steps` são guardados como TEXT (JSON serializado), pois são
 * listas de tamanho variável.
 */
import { openDatabaseSync, type SQLiteDatabase } from 'expo-sqlite';

let db: SQLiteDatabase | null = null;

/** Nome do arquivo do banco no diretório do app. */
const DB_NAME = 'namulada.db';

/** Versão de schema alvo. Incrementar ao adicionar uma migração abaixo. */
const SCHEMA_VERSION = 2;

/**
 * SQL de criação do schema base (versão 0 → estado completo para bancos novos).
 * Em bancos pré-existentes, colunas novas são adicionadas via `migrate`.
 */
const CREATE_RECIPES_TABLE = `
CREATE TABLE IF NOT EXISTS recipes (
  id TEXT PRIMARY KEY NOT NULL,
  title TEXT NOT NULL,
  description TEXT,
  ingredients TEXT NOT NULL DEFAULT '[]',
  steps TEXT NOT NULL DEFAULT '[]',
  category TEXT NOT NULL DEFAULT 'outro',
  prepTimeMinutes INTEGER,
  servings INTEGER,
  photoUri TEXT,
  generatedImageUri TEXT,
  color TEXT,
  isFavorite INTEGER NOT NULL DEFAULT 0,
  rating TEXT,
  usageCount INTEGER NOT NULL DEFAULT 0,
  lastPreparedAt TEXT,
  source TEXT,
  author TEXT,
  ingredientsText TEXT NOT NULL DEFAULT '',
  createdAt TEXT NOT NULL,
  updatedAt TEXT NOT NULL
);
`;

/**
 * Abre (uma vez) e devolve a conexão singleton, garantindo o schema.
 */
export function getDb(): SQLiteDatabase {
  if (db) return db;
  db = openDatabaseSync(DB_NAME);
  ensureSchema(db);
  return db;
}

/**
 * Garante o schema atualizado: cria a tabela base e aplica migrações
 * incrementais conforme `PRAGMA user_version`.
 */
function ensureSchema(database: SQLiteDatabase): void {
  database.execSync('PRAGMA journal_mode = WAL;');
  database.execSync(CREATE_RECIPES_TABLE);
  migrate(database);
}

/**
 * Aplica migrações idempotentes versionadas por `PRAGMA user_version`.
 * Cada bloco roda só uma vez por banco e usa ALTER TABLE para colunas novas.
 */
function migrate(database: SQLiteDatabase): void {
  const row = database.getFirstSync<{ user_version: number }>('PRAGMA user_version');
  const current = row?.user_version ?? 0;

  // v1: coluna desnormalizada `ingredientsText` (só nomes) para busca por LIKE
  // sem casar nas chaves do JSON. CREATE TABLE acima já a inclui em bancos
  // novos; aqui cobrimos bancos pré-existentes.
  if (current < 1) {
    addColumnIfMissing(database, 'recipes', 'ingredientsText', "TEXT NOT NULL DEFAULT ''");
  }

  // v2: coluna `author` (texto livre opcional) — quem criou/origem da receita
  // (autor, site, livro etc.). CREATE TABLE acima já a inclui em bancos novos;
  // aqui cobrimos bancos pré-existentes.
  if (current < 2) {
    addColumnIfMissing(database, 'recipes', 'author', 'TEXT');
  }

  if (current < SCHEMA_VERSION) {
    database.execSync(`PRAGMA user_version = ${SCHEMA_VERSION}`);
  }
}

/** Adiciona uma coluna apenas se ela ainda não existir (ALTER idempotente). */
function addColumnIfMissing(
  database: SQLiteDatabase,
  table: string,
  column: string,
  definition: string,
): void {
  const cols = database.getAllSync<{ name: string }>(`PRAGMA table_info(${table})`);
  if (cols.some((c) => c.name === column)) return;
  database.execSync(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
}
