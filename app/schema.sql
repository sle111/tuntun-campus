-- v1. One transaction stores a restorable room and its queryable business rows.
CREATE TABLE meta(id INTEGER PRIMARY KEY CHECK(id=1),scope TEXT NOT NULL, generation TEXT NOT NULL);
CREATE TABLE sessions(room TEXT PRIMARY KEY, updated INTEGER NOT NULL, state TEXT NOT NULL CHECK(json_valid(state)));
CREATE TABLE accounts(room TEXT REFERENCES sessions ON DELETE CASCADE, seat TEXT, balance INTEGER CHECK(balance>=0), held INTEGER CHECK(held>=0), credit INTEGER, tone INTEGER, since INTEGER, PRIMARY KEY(room,seat));
CREATE TABLE permissions(room TEXT, seat TEXT, policy TEXT CHECK(json_valid(policy)), updated INTEGER, PRIMARY KEY(room,seat),FOREIGN KEY(room,seat) REFERENCES accounts ON DELETE CASCADE);
CREATE TABLE orders(room TEXT REFERENCES sessions ON DELETE CASCADE, id TEXT, owner TEXT, helper TEXT, kind TEXT, stage TEXT, fee INTEGER CHECK(fee>0), revision INTEGER, created INTEGER, PRIMARY KEY(room,id));
CREATE INDEX order_state ON orders(stage,created);
CREATE TABLE events(room TEXT, id TEXT, order_id TEXT, kind TEXT, sender TEXT, receiver TEXT, at TEXT, PRIMARY KEY(room,id),FOREIGN KEY(room,order_id) REFERENCES orders ON DELETE CASCADE);
CREATE INDEX order_timeline ON events(room,order_id,at);
CREATE TABLE ledger(room TEXT, entry TEXT, order_id TEXT, kind TEXT CHECK(kind IN('FREEZE','TOPUP','REFUND_DIFF','REFUND','RELEASE')), seat TEXT, other TEXT, amount INTEGER NOT NULL CHECK(amount>0), at INTEGER, simulated INTEGER, PRIMARY KEY(room,order_id,entry,simulated),FOREIGN KEY(room,order_id) REFERENCES orders ON DELETE CASCADE);
CREATE UNIQUE INDEX settle_once ON ledger(room,order_id,simulated) WHERE kind IN('RELEASE','REFUND');
CREATE TABLE reviews(room TEXT, order_id TEXT, author TEXT, target TEXT, stars INTEGER CHECK(stars BETWEEN 1 AND 5), at TEXT, PRIMARY KEY(room,order_id,author),FOREIGN KEY(room,order_id) REFERENCES orders ON DELETE CASCADE);
CREATE TABLE matches(room TEXT, order_id TEXT, event TEXT, candidate TEXT, position INTEGER, reason TEXT, PRIMARY KEY(room,order_id,event,candidate),FOREIGN KEY(room,order_id) REFERENCES orders ON DELETE CASCADE);
CREATE TABLE journal(room TEXT, seat TEXT, item TEXT, kind TEXT, favorite INTEGER, has_ai INTEGER, updated INTEGER, PRIMARY KEY(room,seat,item),FOREIGN KEY(room,seat) REFERENCES accounts ON DELETE CASCADE);
CREATE TABLE changes(id INTEGER PRIMARY KEY, room TEXT REFERENCES sessions ON DELETE CASCADE, seat TEXT, action TEXT, detail TEXT, at INTEGER);
CREATE INDEX change_time ON changes(at);
CREATE TABLE calls(id INTEGER PRIMARY KEY, kind TEXT, model TEXT, status TEXT, elapsed INTEGER, at INTEGER);
CREATE TABLE writers(pid INTEGER PRIMARY KEY);
PRAGMA user_version=1;
