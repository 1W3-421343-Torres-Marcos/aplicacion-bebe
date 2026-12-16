export interface SqlMigration {
  readonly version: number;
  readonly name: string;
  readonly statements: readonly string[];
}
