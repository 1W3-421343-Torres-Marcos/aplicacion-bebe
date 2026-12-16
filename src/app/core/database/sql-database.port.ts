import { InjectionToken } from '@angular/core';

export type SqlParam = string | number | null;

export interface SqlDatabasePort {
  open(): Promise<void>;
  execute(sql: string): Promise<void>;
  run(sql: string, params?: readonly SqlParam[]): Promise<void>;
  query<T extends Record<string, unknown>>(
    sql: string,
    params?: readonly SqlParam[],
  ): Promise<T[]>;
  beginTransaction(): Promise<void>;
  commitTransaction(): Promise<void>;
  rollbackTransaction(): Promise<void>;
  close(): Promise<void>;
}

export const SQL_DATABASE_PORT = new InjectionToken<SqlDatabasePort>('SQL_DATABASE_PORT');
