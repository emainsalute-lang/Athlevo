import { DatabaseSync } from 'node:sqlite';
export function sqliteBinding(sqlite: DatabaseSync): D1Database {
    type Statement = {
        _sql: string;
        _args: unknown[];
    };
    const wrap = (sql: string, args: unknown[] = []) => ({ bind(...values: unknown[]) { return wrap(sql, values); }, async first(column?: string) { const row = sqlite.prepare(sql).get(...args as never[]); return column ? row?.[column] ?? null : row ?? null; }, async all() { return { success: true, results: sqlite.prepare(sql).all(...args as never[]), meta: {} }; }, async run() { const result = sqlite.prepare(sql).run(...args as never[]); return { success: true, results: [], meta: { changes: Number(result.changes) } }; }, _sql: sql, _args: args });
    return { prepare: (sql: string) => wrap(sql), async batch(statements: Statement[]) {
            sqlite.exec('BEGIN IMMEDIATE');
            try {
                const results = statements.map(s => {
                    const statement = sqlite.prepare(s._sql);
                    if (s._sql.trimStart().startsWith('SELECT'))
                        return { success: true, results: statement.all(...s._args as never[]), meta: {} };
                    const r = statement.run(...s._args as never[]);
                    return { success: true, results: [], meta: { changes: Number(r.changes) } };
                });
                sqlite.exec('COMMIT');
                return results;
            }
            catch (e) {
                sqlite.exec('ROLLBACK');
                throw e;
            }
        } } as unknown as D1Database;
}
