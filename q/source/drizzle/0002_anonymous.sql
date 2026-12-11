CREATE TABLE polls(room INTEGER PRIMARY KEY, start INTEGER NOT NULL);
--> statement-breakpoint
CREATE TABLE ballots(id TEXT PRIMARY KEY,room INTEGER NOT NULL,answers TEXT);
--> statement-breakpoint
CREATE INDEX poll_ballots ON ballots(room);
