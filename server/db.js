// データベースの版管理（マイグレーション）。番号順に一度だけ適用し、schema_migrations に記録する。
// 保存先は node:sqlite（追加の DB サーバー不要・費用ゼロ）。SQL は Postgres へ移しやすい書き方にそろえる。
export const migrations = [
  [
    1,
    "users: profile, guest, roles, plans, consent",
    `ALTER TABLE users ADD COLUMN guest INTEGER NOT NULL DEFAULT 0;
     ALTER TABLE users ADD COLUMN display TEXT;
     ALTER TABLE users ADD COLUMN country TEXT;
     ALTER TABLE users ADD COLUMN avatar TEXT;
     ALTER TABLE users ADD COLUMN bio TEXT;
     ALTER TABLE users ADD COLUMN locale TEXT;
     ALTER TABLE users ADD COLUMN role TEXT NOT NULL DEFAULT 'user';
     ALTER TABLE users ADD COLUMN plan TEXT NOT NULL DEFAULT 'free';
     ALTER TABLE users ADD COLUMN banned INTEGER NOT NULL DEFAULT 0;
     ALTER TABLE users ADD COLUMN consent_version TEXT;
     ALTER TABLE users ADD COLUMN consent_at INTEGER;
     ALTER TABLE users ADD COLUMN friend_code TEXT;
     ALTER TABLE users ADD COLUMN visibility TEXT NOT NULL DEFAULT 'public';
     ALTER TABLE users ADD COLUMN family_owner INTEGER;
     CREATE UNIQUE INDEX IF NOT EXISTS users_friend_code ON users(friend_code);`,
  ],
  [
    2,
    "social: friends, blocks, playlists",
    `CREATE TABLE friends(requester INTEGER NOT NULL, addressee INTEGER NOT NULL, status TEXT NOT NULL, created INTEGER NOT NULL, PRIMARY KEY(requester, addressee));
     CREATE TABLE blocks(user INTEGER NOT NULL, target INTEGER NOT NULL, created INTEGER NOT NULL, PRIMARY KEY(user, target));
     CREATE TABLE playlists(id TEXT PRIMARY KEY, owner INTEGER NOT NULL, name TEXT NOT NULL, songs TEXT NOT NULL, visibility TEXT NOT NULL DEFAULT 'private', share_token TEXT UNIQUE, updated INTEGER NOT NULL);`,
  ],
  [
    3,
    "scores, runs, battles, tournaments",
    `CREATE TABLE runs(token TEXT PRIMARY KEY, user INTEGER NOT NULL, song_key TEXT NOT NULL, algo TEXT NOT NULL, started INTEGER NOT NULL, used INTEGER NOT NULL DEFAULT 0);
     CREATE TABLE scores(id TEXT PRIMARY KEY, user INTEGER NOT NULL, song_key TEXT NOT NULL, algo TEXT NOT NULL, total REAL NOT NULL, items TEXT NOT NULL, duration REAL NOT NULL, voiced REAL NOT NULL, key_shift INTEGER NOT NULL DEFAULT 0, speed REAL NOT NULL DEFAULT 1, mode TEXT NOT NULL, visibility TEXT NOT NULL DEFAULT 'public', flagged INTEGER NOT NULL DEFAULT 0, flag_reason TEXT, hidden INTEGER NOT NULL DEFAULT 0, country TEXT, created INTEGER NOT NULL, week TEXT NOT NULL, month TEXT NOT NULL);
     CREATE INDEX scores_song ON scores(song_key, algo, total DESC);
     CREATE INDEX scores_user ON scores(user, created DESC);
     CREATE TABLE battles(id TEXT PRIMARY KEY, song_key TEXT NOT NULL, algo TEXT NOT NULL, key_shift INTEGER NOT NULL, speed REAL NOT NULL, creator INTEGER NOT NULL, creator_score TEXT NOT NULL, opponent INTEGER, opponent_score TEXT, status TEXT NOT NULL, created INTEGER NOT NULL, expires INTEGER NOT NULL);
     CREATE TABLE tournaments(id TEXT PRIMARY KEY, title TEXT NOT NULL, song_key TEXT NOT NULL, algo TEXT NOT NULL, starts INTEGER NOT NULL, ends INTEGER NOT NULL, created_by INTEGER NOT NULL);`,
  ],
  [
    4,
    "media, duets",
    `CREATE TABLE media(id TEXT PRIMARY KEY, owner INTEGER NOT NULL, kind TEXT NOT NULL, song_key TEXT NOT NULL, processed INTEGER NOT NULL DEFAULT 0, source TEXT, visibility TEXT NOT NULL DEFAULT 'private', share_token TEXT UNIQUE, path TEXT NOT NULL, bytes INTEGER NOT NULL, mime TEXT NOT NULL, hidden INTEGER NOT NULL DEFAULT 0, created INTEGER NOT NULL);
     CREATE TABLE duets(id TEXT PRIMARY KEY, song_key TEXT NOT NULL, part_a TEXT NOT NULL, part_b TEXT, owner_a INTEGER NOT NULL, owner_b INTEGER, visibility TEXT NOT NULL DEFAULT 'unlisted', share_token TEXT UNIQUE NOT NULL, created INTEGER NOT NULL);`,
  ],
  [
    5,
    "moderation, audit, errors",
    `CREATE TABLE reports(id TEXT PRIMARY KEY, reporter INTEGER NOT NULL, target_type TEXT NOT NULL, target_id TEXT NOT NULL, reason TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'open', resolution TEXT, resolved_by INTEGER, created INTEGER NOT NULL);
     CREATE TABLE audit(id INTEGER PRIMARY KEY, actor INTEGER, action TEXT NOT NULL, target TEXT, detail TEXT, created INTEGER NOT NULL);
     CREATE TABLE errors(id INTEGER PRIMARY KEY, route TEXT, message TEXT, created INTEGER NOT NULL);`,
  ],
  [
    6,
    "commerce: catalog, subscriptions, payments, usage, settings",
    `CREATE TABLE catalog(song_key TEXT PRIMARY KEY, title TEXT NOT NULL, artist TEXT NOT NULL, rights_holder TEXT NOT NULL, license TEXT NOT NULL, regions TEXT NOT NULL, valid_from INTEGER, valid_to INTEGER, permissions TEXT NOT NULL, source TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'active', updated INTEGER NOT NULL);
     CREATE TABLE subscriptions(user INTEGER PRIMARY KEY, plan TEXT NOT NULL, provider TEXT NOT NULL, status TEXT NOT NULL, period_end INTEGER, external_id TEXT, test INTEGER NOT NULL DEFAULT 1, updated INTEGER NOT NULL);
     CREATE TABLE payment_events(id TEXT PRIMARY KEY, provider TEXT NOT NULL, type TEXT NOT NULL, user INTEGER, payload TEXT NOT NULL, created INTEGER NOT NULL);
     CREATE TABLE usage_counters(user INTEGER NOT NULL, day TEXT NOT NULL, metric TEXT NOT NULL, n REAL NOT NULL, PRIMARY KEY(user, day, metric));
     CREATE TABLE settings(key TEXT PRIMARY KEY, value TEXT NOT NULL);
     CREATE TABLE activity(user INTEGER NOT NULL, day TEXT NOT NULL, PRIMARY KEY(user, day));`,
  ],
  [
    7,
    "jobs",
    `CREATE TABLE jobs(id TEXT PRIMARY KEY, user INTEGER, type TEXT NOT NULL, status TEXT NOT NULL, progress REAL NOT NULL DEFAULT 0, attempts INTEGER NOT NULL DEFAULT 0, max_attempts INTEGER NOT NULL DEFAULT 3, input TEXT, result TEXT, error TEXT, created INTEGER NOT NULL, updated INTEGER NOT NULL);`,
  ],
  [
    8,
    "game: progress, missions, achievements, guilds, raids",
    `CREATE TABLE game(user INTEGER PRIMARY KEY, xp INTEGER NOT NULL DEFAULT 0, coins INTEGER NOT NULL DEFAULT 0, outfit TEXT, owned TEXT NOT NULL DEFAULT '[]', stats TEXT NOT NULL DEFAULT '{}', difficulty TEXT NOT NULL DEFAULT 'normal', streak INTEGER NOT NULL DEFAULT 0, last_day TEXT);
     CREATE TABLE missions(user INTEGER NOT NULL, day TEXT NOT NULL, code TEXT NOT NULL, progress REAL NOT NULL DEFAULT 0, done INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(user, day, code));
     CREATE TABLE achievements(user INTEGER NOT NULL, code TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY(user, code));
     CREATE TABLE xp_log(score_id TEXT PRIMARY KEY, user INTEGER NOT NULL, xp INTEGER NOT NULL, created INTEGER NOT NULL);
     CREATE TABLE guilds(id TEXT PRIMARY KEY, name TEXT NOT NULL UNIQUE COLLATE NOCASE, owner INTEGER NOT NULL, created INTEGER NOT NULL);
     CREATE TABLE guild_members(guild TEXT NOT NULL, user INTEGER NOT NULL PRIMARY KEY, role TEXT NOT NULL, joined INTEGER NOT NULL);
     CREATE TABLE raid_hits(guild TEXT NOT NULL, week TEXT NOT NULL, user INTEGER NOT NULL, score_id TEXT NOT NULL PRIMARY KEY, dmg INTEGER NOT NULL, created INTEGER NOT NULL);`,
  ],
  [
    9,
    "access: song plans, guest claims, family profiles and battles",
    `ALTER TABLE catalog ADD COLUMN plan TEXT NOT NULL DEFAULT 'free';
     ALTER TABLE scores ADD COLUMN profile TEXT;
     CREATE TABLE guest_claims(token TEXT PRIMARY KEY, guest INTEGER NOT NULL, expires INTEGER NOT NULL);
     CREATE TABLE profiles(id TEXT PRIMARY KEY, owner INTEGER NOT NULL, name TEXT NOT NULL, avatar TEXT, created INTEGER NOT NULL);
     CREATE INDEX profiles_owner ON profiles(owner);
     CREATE TABLE family_battles(id TEXT PRIMARY KEY, owner INTEGER NOT NULL, song_key TEXT NOT NULL, algo TEXT NOT NULL, created INTEGER NOT NULL, ends INTEGER NOT NULL);`,
  ],
];

export function migrate(db) {
  db.exec(
    "CREATE TABLE IF NOT EXISTS schema_migrations(version INTEGER PRIMARY KEY, name TEXT NOT NULL, applied INTEGER NOT NULL)",
  );
  const done = new Set(
    db
      .prepare("SELECT version FROM schema_migrations")
      .all()
      .map((r) => r.version),
  );
  for (const [version, name, sql] of migrations) {
    if (done.has(version)) continue;
    db.exec("BEGIN");
    try {
      for (const stmt of sql.split(/;\s*(?:\n|$)/).map((s) => s.trim()).filter(Boolean)) {
        // 列追加は、手で先に足してあった場合も通す
        try {
          db.exec(stmt);
        } catch (e) {
          if (!/duplicate column/i.test(e.message)) throw e;
        }
      }
      db.prepare("INSERT INTO schema_migrations VALUES(?, ?, ?)").run(version, name, Date.now());
      db.exec("COMMIT");
    } catch (e) {
      db.exec("ROLLBACK");
      throw Error("migration " + version + " failed: " + e.message);
    }
  }
  return db.prepare("SELECT max(version) v FROM schema_migrations").get().v;
}
