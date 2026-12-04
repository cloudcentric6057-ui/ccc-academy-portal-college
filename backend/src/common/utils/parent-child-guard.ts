import { BadRequestException, ConflictException, HttpStatus } from '@nestjs/common';

export const PARENT_DELETE_BLOCKED_MESSAGE =
  'Unable to delete this record. Please delete all associated child records first.';

export interface ChildRecordReference {
  id: string;
  entityType: string;
  name: string;
}

export interface ChildSummaryGroup {
  entityType: string;
  count: number;
  names: string[];
}

export class ParentHasChildrenException extends ConflictException {
  constructor(children: ChildRecordReference[], parentEntity = 'record') {
    const grouped: Record<string, ChildRecordReference[]> = {};
    for (const child of children) {
      if (!grouped[child.entityType]) grouped[child.entityType] = [];
      grouped[child.entityType].push(child);
    }

    const childSummary: ChildSummaryGroup[] = Object.entries(grouped).map(([entityType, items]) => ({
      entityType,
      count: items.length,
      names: items.map((item) => item.name),
    }));

    super({
      statusCode: HttpStatus.CONFLICT,
      error: 'PARENT_HAS_CHILDREN',
      message: PARENT_DELETE_BLOCKED_MESSAGE,
      parentEntity,
      totalChildren: children.length,
      childSummary,
      childRecords: children,
    });
  }
}

export function assertNoChildRecords(
  parentEntity: string,
  groups: Array<{
    entityType: string;
    rows: Array<{ id: string } & Record<string, any>>;
    formatName: (row: any) => string;
  }>,
): void {
  const collected: ChildRecordReference[] = [];
  for (const group of groups) {
    for (const row of group.rows || []) {
      collected.push({
        id: row.id,
        entityType: group.entityType,
        name: group.formatName(row),
      });
    }
  }

  if (collected.length > 0) {
    throw new ParentHasChildrenException(collected, parentEntity);
  }
}

const LOCKABLE_TABLES = new Set([
  'colleges',
  'courses',
  'batches',
  'trainers',
  'coordinators',
  'salesforce_orgs',
  'postman_collections',
]);

/**
 * Executes child-existence check and parent deletion atomically inside a single DB transaction,
 * acquiring a PostgreSQL row lock (SELECT ... FOR UPDATE) when running against Prisma so concurrent
 * child inserts or parallel deletes cannot bypass parent-child referential validation.
 */
export async function runLockedParentDelete<T>(
  prisma: any,
  tableName: string,
  parentId: string,
  fn: (tx: any) => Promise<T>,
): Promise<T> {
  if (!prisma || typeof prisma.$transaction !== 'function') {
    return fn(prisma);
  }
  return prisma.$transaction(async (tx: any) => {
    if (LOCKABLE_TABLES.has(tableName) && typeof tx.$executeRawUnsafe === 'function') {
      await tx.$executeRawUnsafe(`SELECT id FROM "${tableName}" WHERE id = $1 FOR UPDATE`, parentId);
    }
    return fn(tx);
  });
}

/**
 * Verifies that a parent record exists and is not soft-deleted before linking a child record.
 */
export async function ensureParentRecordExists(
  delegate: { findFirst: (args: any) => Promise<any> } | undefined,
  id: string,
  label: string,
  extraWhere: Record<string, any> = {},
  fieldName?: string,
): Promise<any> {
  if (!delegate || typeof delegate.findFirst !== 'function') return null;
  const parent = await delegate.findFirst({
    where: { id, deletedAt: null, ...extraWhere },
  });
  if (!parent) {
    const msg = `Selected ${label} does not exist or has been deleted.`;
    throw new BadRequestException(
      fieldName
        ? {
            statusCode: HttpStatus.BAD_REQUEST,
            error: 'INVALID_PARENT_RELATION',
            message: msg,
            field: fieldName,
            fieldErrors: { [fieldName]: msg },
          }
        : msg,
    );
  }
  return parent;
}
