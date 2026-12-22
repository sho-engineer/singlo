-- 移行（server/db.js）をすべて適用した後の形。node tests/security.test.js --write で更新
CREATE TABLE achievements(
  user INTEGER NOT NULL,
  code TEXT NOT NULL,
  at INTEGER NOT NULL,
  PRIMARY KEY(user,
  code));

CREATE TABLE activity(
  user INTEGER NOT NULL,
  day TEXT NOT NULL,
  PRIMARY KEY(user,
  day));

CREATE TABLE audit(
  id INTEGER PRIMARY KEY,
  actor INTEGER,
  action TEXT NOT NULL,
  target TEXT,
  detail TEXT,
  created INTEGER NOT NULL);

CREATE TABLE battles(
  id TEXT PRIMARY KEY,
  song_key TEXT NOT NULL,
  algo TEXT NOT NULL,
  key_shift INTEGER NOT NULL,
  speed REAL NOT NULL,
  creator INTEGER NOT NULL,
  creator_score TEXT NOT NULL,
  opponent INTEGER,
  opponent_score TEXT,
  status TEXT NOT NULL,
  created INTEGER NOT NULL,
  expires INTEGER NOT NULL);

CREATE TABLE blocks(
  user INTEGER NOT NULL,
  target INTEGER NOT NULL,
  created INTEGER NOT NULL,
  PRIMARY KEY(user,
  target));

CREATE TABLE catalog(
  song_key TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  artist TEXT NOT NULL,
  rights_holder TEXT NOT NULL,
  license TEXT NOT NULL,
  regions TEXT NOT NULL,
  valid_from INTEGER,
  valid_to INTEGER,
  permissions TEXT NOT NULL,
  source TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active',
  updated INTEGER NOT NULL,
  plan TEXT NOT NULL DEFAULT 'free');

CREATE TABLE duets(
  id TEXT PRIMARY KEY,
  song_key TEXT NOT NULL,
  part_a TEXT NOT NULL,
  part_b TEXT,
  owner_a INTEGER NOT NULL,
  owner_b INTEGER,
  visibility TEXT NOT NULL DEFAULT 'unlisted',
  share_token TEXT UNIQUE NOT NULL,
  created INTEGER NOT NULL);

CREATE TABLE errors(
  id INTEGER PRIMARY KEY,
  route TEXT,
  message TEXT,
  created INTEGER NOT NULL);

CREATE TABLE family_battles(
  id TEXT PRIMARY KEY,
  owner INTEGER NOT NULL,
  song_key TEXT NOT NULL,
  algo TEXT NOT NULL,
  created INTEGER NOT NULL,
  ends INTEGER NOT NULL);

CREATE TABLE friends(
  requester INTEGER NOT NULL,
  addressee INTEGER NOT NULL,
  status TEXT NOT NULL,
  created INTEGER NOT NULL,
  PRIMARY KEY(requester,
  addressee));

CREATE TABLE game(
  user INTEGER PRIMARY KEY,
  xp INTEGER NOT NULL DEFAULT 0,
  coins INTEGER NOT NULL DEFAULT 0,
  outfit TEXT,
  owned TEXT NOT NULL DEFAULT '[]',
  stats TEXT NOT NULL DEFAULT '{}',
  difficulty TEXT NOT NULL DEFAULT 'normal',
  streak INTEGER NOT NULL DEFAULT 0,
  last_day TEXT);

CREATE TABLE guest_claims(
  token TEXT PRIMARY KEY,
  guest INTEGER NOT NULL,
  expires INTEGER NOT NULL);

CREATE TABLE guild_members(
  guild TEXT NOT NULL,
  user INTEGER NOT NULL PRIMARY KEY,
  role TEXT NOT NULL,
  joined INTEGER NOT NULL);

CREATE TABLE guilds(
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL UNIQUE COLLATE NOCASE,
  owner INTEGER NOT NULL,
  created INTEGER NOT NULL);

CREATE TABLE jobs(
  id TEXT PRIMARY KEY,
  user INTEGER,
  type TEXT NOT NULL,
  status TEXT NOT NULL,
  progress REAL NOT NULL DEFAULT 0,
  attempts INTEGER NOT NULL DEFAULT 0,
  max_attempts INTEGER NOT NULL DEFAULT 3,
  input TEXT,
  result TEXT,
  error TEXT,
  created INTEGER NOT NULL,
  updated INTEGER NOT NULL);

CREATE TABLE media(
  id TEXT PRIMARY KEY,
  owner INTEGER NOT NULL,
  kind TEXT NOT NULL,
  song_key TEXT NOT NULL,
  processed INTEGER NOT NULL DEFAULT 0,
  source TEXT,
  visibility TEXT NOT NULL DEFAULT 'private',
  share_token TEXT UNIQUE,
  path TEXT NOT NULL,
  bytes INTEGER NOT NULL,
  mime TEXT NOT NULL,
  hidden INTEGER NOT NULL DEFAULT 0,
  created INTEGER NOT NULL);

CREATE TABLE missions(
  user INTEGER NOT NULL,
  day TEXT NOT NULL,
  code TEXT NOT NULL,
  progress REAL NOT NULL DEFAULT 0,
  done INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY(user,
  day,
  code));

CREATE TABLE payment_events(
  id TEXT PRIMARY KEY,
  provider TEXT NOT NULL,
  type TEXT NOT NULL,
  user INTEGER,
  payload TEXT NOT NULL,
  created INTEGER NOT NULL);

CREATE TABLE playlists(
  id TEXT PRIMARY KEY,
  owner INTEGER NOT NULL,
  name TEXT NOT NULL,
  songs TEXT NOT NULL,
  visibility TEXT NOT NULL DEFAULT 'private',
  share_token TEXT UNIQUE,
  updated INTEGER NOT NULL);

CREATE TABLE profiles(
  id TEXT PRIMARY KEY,
  owner INTEGER NOT NULL,
  name TEXT NOT NULL,
  avatar TEXT,
  created INTEGER NOT NULL);

CREATE TABLE raid_hits(
  guild TEXT NOT NULL,
  week TEXT NOT NULL,
  user INTEGER NOT NULL,
  score_id TEXT NOT NULL PRIMARY KEY,
  dmg INTEGER NOT NULL,
  created INTEGER NOT NULL);

CREATE TABLE reports(
  id TEXT PRIMARY KEY,
  reporter INTEGER NOT NULL,
  target_type TEXT NOT NULL,
  target_id TEXT NOT NULL,
  reason TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open',
  resolution TEXT,
  resolved_by INTEGER,
  created INTEGER NOT NULL);

CREATE TABLE runs(
  token TEXT PRIMARY KEY,
  user INTEGER NOT NULL,
  song_key TEXT NOT NULL,
  algo TEXT NOT NULL,
  started INTEGER NOT NULL,
  used INTEGER NOT NULL DEFAULT 0);

CREATE TABLE schema_migrations(
  version INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  applied INTEGER NOT NULL);

CREATE TABLE scores(
  id TEXT PRIMARY KEY,
  user INTEGER NOT NULL,
  song_key TEXT NOT NULL,
  algo TEXT NOT NULL,
  total REAL NOT NULL,
  items TEXT NOT NULL,
  duration REAL NOT NULL,
  voiced REAL NOT NULL,
  key_shift INTEGER NOT NULL DEFAULT 0,
  speed REAL NOT NULL DEFAULT 1,
  mode TEXT NOT NULL,
  visibility TEXT NOT NULL DEFAULT 'public',
  flagged INTEGER NOT NULL DEFAULT 0,
  flag_reason TEXT,
  hidden INTEGER NOT NULL DEFAULT 0,
  country TEXT,
  created INTEGER NOT NULL,
  week TEXT NOT NULL,
  month TEXT NOT NULL,
  profile TEXT);

CREATE TABLE sessions(
   token TEXT PRIMARY KEY,
  user INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires INTEGER NOT NULL);

CREATE TABLE settings(
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL);

CREATE TABLE subscriptions(
  user INTEGER PRIMARY KEY,
  plan TEXT NOT NULL,
  provider TEXT NOT NULL,
  status TEXT NOT NULL,
  period_end INTEGER,
  external_id TEXT,
  test INTEGER NOT NULL DEFAULT 1,
  updated INTEGER NOT NULL);

CREATE TABLE tournaments(
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  song_key TEXT NOT NULL,
  algo TEXT NOT NULL,
  starts INTEGER NOT NULL,
  ends INTEGER NOT NULL,
  created_by INTEGER NOT NULL);

CREATE TABLE usage(
  day TEXT PRIMARY KEY,
  coach_calls INTEGER NOT NULL);

CREATE TABLE usage_counters(
  user INTEGER NOT NULL,
  day TEXT NOT NULL,
  metric TEXT NOT NULL,
  n REAL NOT NULL,
  PRIMARY KEY(user,
  day,
  metric));

CREATE TABLE users(
   id INTEGER PRIMARY KEY,
  name TEXT NOT NULL UNIQUE COLLATE NOCASE,
  salt BLOB NOT NULL,
  hash BLOB NOT NULL,
  data TEXT,
  created INTEGER NOT NULL,
  google TEXT,
  guest INTEGER NOT NULL DEFAULT 0,
  display TEXT,
  country TEXT,
  avatar TEXT,
  bio TEXT,
  locale TEXT,
  role TEXT NOT NULL DEFAULT 'user',
  plan TEXT NOT NULL DEFAULT 'free',
  banned INTEGER NOT NULL DEFAULT 0,
  consent_version TEXT,
  consent_at INTEGER,
  friend_code TEXT,
  visibility TEXT NOT NULL DEFAULT 'public',
  family_owner INTEGER);

CREATE TABLE xp_log(
  score_id TEXT PRIMARY KEY,
  user INTEGER NOT NULL,
  xp INTEGER NOT NULL,
  created INTEGER NOT NULL);

CREATE INDEX profiles_owner ON profiles(
  owner);

CREATE INDEX scores_song ON scores(
  song_key,
  algo,
  total DESC);

CREATE INDEX scores_user ON scores(
  user,
  created DESC);

CREATE UNIQUE INDEX users_friend_code ON users(
  friend_code);

CREATE UNIQUE INDEX users_google ON users(
  google);
