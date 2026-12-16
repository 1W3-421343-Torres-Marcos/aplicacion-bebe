import { SqlMigration } from './migration.model';
import { V1_INITIAL_SCHEMA } from './v1-initial-schema';
import { V2_BREASTFEEDING_SCHEMA } from './v2-breastfeeding-schema';

export const ALL_MIGRATIONS: readonly SqlMigration[] = [
  V1_INITIAL_SCHEMA,
  V2_BREASTFEEDING_SCHEMA,
];
