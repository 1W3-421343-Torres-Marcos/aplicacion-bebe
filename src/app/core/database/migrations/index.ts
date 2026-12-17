import { SqlMigration } from './migration.model';
import { V1_INITIAL_SCHEMA } from './v1-initial-schema';
import { V2_BREASTFEEDING_SCHEMA } from './v2-breastfeeding-schema';
import { V3_DIAPERS_SCHEMA } from './v3-diapers-schema';
import { V4_MATERNAL_DISCOMFORTS_SCHEMA } from './v4-maternal-discomforts-schema';
import { V5_MILK_BANK_SCHEMA } from './v5-milk-bank-schema';
import { V6_GROWTH_SLEEP_SCHEMA } from './v6-growth-sleep-schema';

export const ALL_MIGRATIONS: readonly SqlMigration[] = [
  V1_INITIAL_SCHEMA,
  V2_BREASTFEEDING_SCHEMA,
  V3_DIAPERS_SCHEMA,
  V4_MATERNAL_DISCOMFORTS_SCHEMA,
  V5_MILK_BANK_SCHEMA,
  V6_GROWTH_SLEEP_SCHEMA,
];
