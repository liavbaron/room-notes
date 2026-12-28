/** What the repositories need from PostgreSQL: run one statement and get its rows. */
export interface SqlDatabase {
  query<Row>(sql: string, params?: readonly unknown[]): Promise<Row[]>;
  close(): Promise<void>;
}
