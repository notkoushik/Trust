// Stands in for the database in test.mjs: Postgres itself, running in memory,
// behind the one part of the pg library that store.js uses
import { PGlite } from "@electric-sql/pglite";
import pg from "pg";

const db = new PGlite();
pg.Pool = class {
  constructor(options) {
    this.options = options;
  }
  on() {}
  async query(text, values) {
    if (!values) return db.exec(text);
    const { rows, affectedRows } = await db.query(text, values);
    for (const row of rows) if (row.data) row.data = Buffer.from(row.data);
    return { rows, rowCount: affectedRows || rows.length };
  }
};
