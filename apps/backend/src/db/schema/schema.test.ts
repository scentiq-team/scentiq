import { getTableConfig } from 'drizzle-orm/pg-core';
import { describe, expect, it } from 'vitest';
import * as schema from './index.js';

const tables = [
  schema.auditLogs,
  schema.collections,
  schema.collectionProducts,
  schema.mediaAssets,
  schema.mediaVariants,
  schema.products,
  schema.productVariants,
  schema.productNotes,
  schema.productTags,
  schema.productImages,
  schema.sampleDataRegistry,
  schema.slugRedirects,
  schema.brands,
  schema.categories,
  schema.families,
  schema.familyAdjacency,
  schema.noteGroups,
  schema.notes,
  schema.noteAliases,
  schema.tags,
] as const;

describe('database schema', () => {
  it('defines all expected database tables', () => {
    const configs = tables.map((table) => getTableConfig(table));

    expect(configs.map((config) => config.name)).toEqual([
      'audit_logs',
      'collections',
      'collection_products',
      'media_assets',
      'media_variants',
      'products',
      'product_variants',
      'product_notes',
      'product_tags',
      'product_images',
      'sample_data_registry',
      'slug_redirects',
      'brands',
      'categories',
      'families',
      'family_adjacency',
      'note_groups',
      'notes',
      'note_aliases',
      'tags',
    ]);

    for (const config of configs) {
      expect(config.columns.length, config.name).toBeGreaterThan(0);
    }
  });

  it('resolves all schema constraints and foreign-key references', () => {
    const configs = tables.map((table) => getTableConfig(table));

    const totalChecks = configs.reduce((total, config) => total + config.checks.length, 0);

    const totalForeignKeys = configs.reduce(
      (total, config) => total + config.foreignKeys.length,
      0,
    );

    expect(totalChecks).toBeGreaterThan(0);
    expect(totalForeignKeys).toBeGreaterThan(0);
  });
});
