import { SqlMigration } from './migration.model';
import { V1_INITIAL_SCHEMA } from './v1-initial-schema';

export const ALL_MIGRATIONS: readonly SqlMigration[] = [V1_INITIAL_SCHEMA];
