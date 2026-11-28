// The slug rules (ADR-0002) for every kind of entity that has an address, not only the ones that
// already have a service: a slug that is taken or retired cannot be claimed by another entity, the
// owner can take its own old slug back, a suggestion skips live and retired slugs, and an old address
// resolves to the entity's CURRENT slug.

import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createDatabase, type Database } from '../../db/client.js';
import { collections } from '../../db/schema/collections.js';
import { brands, categories, notes } from '../../db/schema/taxonomy.js';
import { createTestDatabase, describeDb, type TestDatabase } from '../../test/database.js';
import { CatalogError } from './errors.js';
import { claimSlug, findRedirectTarget, retireSlug } from './slugs.js';

describeDb('slugs for every entity type', () => {
  let testDb: TestDatabase;
  let database: Database;
  const db = () => database.db;

  beforeAll(async () => {
    testDb = await createTestDatabase();
    database = createDatabase({ url: testDb.appUrl, poolMax: 2 });
  });

  afterAll(async () => {
    await database.close();
    await testDb.drop();
  });

  // One way to create a row with a slug for each type, returning its id.
  const create = {
    brand: async (slug: string) =>
      (await db().insert(brands).values({ slug, nameAr: 'ا', nameEn: slug }).returning())[0]?.id,
    category: async (slug: string) =>
      (await db().insert(categories).values({ slug, nameAr: 'ا', nameEn: slug }).returning())[0]
        ?.id,
    collection: async (slug: string) =>
      (await db().insert(collections).values({ slug, kind: 'manual', nameAr: 'ا' }).returning())[0]
        ?.id,
    note: async (slug: string) => {
      const [group] = await db().query.noteGroups.findMany({ limit: 1 });
      const [row] = await db()
        .insert(notes)
        .values({ slug, nameAr: 'ا', nameEn: slug, groupId: group?.id as string })
        .returning();
      return row?.id;
    },
  } as const;

  for (const type of ['brand', 'category', 'collection'] as const) {
    describe(type, () => {
      it('refuses a slug another row has, refuses a retired one, and lets the owner take it back', async () => {
        const owner = await create[type](`${type}-owner`);
        const other = await create[type](`${type}-other`);
        if (owner === undefined || other === undefined) throw new Error('no row');

        await expect(
          claimSlug(db(), type, { desired: `${type}-owner`, source: 'x', entityId: other }),
        ).rejects.toMatchObject({ reason: 'slug_taken' });

        await retireSlug(db(), type, owner, `${type}-old`);
        await expect(
          claimSlug(db(), type, { desired: `${type}-old`, source: 'x', entityId: other }),
        ).rejects.toMatchObject({ reason: 'slug_reserved' });
        await expect(
          claimSlug(db(), type, { desired: `${type}-old`, source: 'x' }),
        ).rejects.toBeInstanceOf(CatalogError);

        // the owner takes its own retired slug back: allowed, and the redirect row goes away
        expect(
          await claimSlug(db(), type, { desired: `${type}-old`, source: 'x', entityId: owner }),
        ).toBe(`${type}-old`);
        expect(await findRedirectTarget(db(), type, `${type}-old`)).toBeUndefined();
      });

      it('suggests a free slug, skipping live and retired ones, and resolves an old address', async () => {
        const first = await create[type](`${type}-suggest`);
        if (first === undefined) throw new Error('no row');
        await retireSlug(db(), type, first, `${type}-suggest-2`);

        expect(await claimSlug(db(), type, { source: `${type} suggest` })).toBe(
          `${type}-suggest-3`,
        );
        expect(await findRedirectTarget(db(), type, `${type}-suggest-2`)).toBe(`${type}-suggest`);
      });
    });
  }

  it('suggests a slug from a name that gives nothing to slugify by falling back to the type', async () => {
    expect(await claimSlug(db(), 'collection', { source: '!!!' })).toBe('collection');
  });

  it('suggests slugs for notes and products too, and finds nothing for an unknown address', async () => {
    expect(await claimSlug(db(), 'note', { source: 'Rose Water' })).toBe('rose-water');
    expect(await claimSlug(db(), 'product', { source: 'Rose Water' })).toBe('rose-water');
    expect(await findRedirectTarget(db(), 'note', 'never-existed')).toBeUndefined();
    expect(await findRedirectTarget(db(), 'product', 'never-existed')).toBeUndefined();
  });

  it('an old address whose entity is gone resolves to nothing', async () => {
    const ghost = '00000000-0000-7000-8000-000000000000';
    await retireSlug(db(), 'collection', ghost, 'ghost-slug').catch(() => undefined);
    expect(await findRedirectTarget(db(), 'collection', 'ghost-slug')).toBeUndefined();
  });
});
