import { BadRequestException, NotFoundException } from '../lib/errors';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../lib/prisma';
import { AuditLogsService } from './audit-logs.service';

export interface ParsedPostmanEndpoint {
  name: string;
  folder: string;
  category: string;
  method: string;
  rawUrl: string;
  path: string;
  headers: Array<{ key: string; value: string }>;
  queryParams: Array<{ key: string; value: string; disabled?: boolean }>;
  body: string | null;
}

const SENSITIVE_KEYS = /secret|password|token|authorization|api_key|apikey/i;

function classifyEndpoint(name: string, path: string, rawUrl: string): string {
  const hay = `${name} ${path} ${rawUrl}`.toLowerCase();
  if (hay.includes('oauth2') || hay.includes('auth')) return 'Authentication';
  if (hay.includes('apextrigger')) return 'Apex Triggers';
  if (hay.includes('apexclass')) return 'Apex Classes';
  if (hay.includes('flowdefinition')) return 'Flows';
  if (hay.includes('validationrule')) return 'Validation Rules';
  if (hay.includes('recordtype')) return 'Record Types';
  if (hay.includes('profile')) return 'Profiles';
  if (hay.includes('permissionset')) return 'Permission Sets';
  if (hay.includes('customtab')) return 'Custom Tabs';
  if (hay.includes('auradefinition')) return 'Aura Components';
  if (hay.includes('lightningcomponent')) return 'Lightning Web Components';
  if (hay.includes('entitydefinition') || hay.includes('describe')) return 'Object Metadata & Fields';
  if (hay.includes('tooling')) return 'Tooling API';
  if (hay.includes('sobjects')) return 'Standard & Custom Objects';
  if (hay.includes('query')) return 'Records & SOQL';
  return 'Other Salesforce Metadata';
}

function redactText(val: string): string {
  return val.replace(/([?&](?:client_secret|password|refresh_token|access_token)=)[^&]+/gi, '$1[REDACTED]');
}

function sanitizeJsonValue(node: any): any {
  if (Array.isArray(node)) return node.map(sanitizeJsonValue);
  if (node && typeof node === 'object') {
    const out: Record<string, any> = {};
    for (const [k, v] of Object.entries(node)) {
      if (SENSITIVE_KEYS.test(k) && typeof v === 'string') {
        out[k] = v.startsWith('{{') ? v : '[REDACTED]';
      } else if (k === 'key' && typeof v === 'string' && SENSITIVE_KEYS.test(v) && 'value' in node) {
        out[k] = v;
      } else if (k === 'value' && typeof node.key === 'string' && SENSITIVE_KEYS.test(node.key) && typeof v === 'string') {
        out[k] = v.startsWith('{{') ? v : '[REDACTED]';
      } else if (k === 'raw' && typeof v === 'string') {
        out[k] = redactText(v);
      } else {
        out[k] = sanitizeJsonValue(v);
      }
    }
    return out;
  }
  return node;
}

export class PostmanCollectionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLogs: AuditLogsService,
  ) {}

  parseCollectionJson(rawJson: any) {
    if (!rawJson || typeof rawJson !== 'object' || !rawJson.info || !Array.isArray(rawJson.item)) {
      throw new BadRequestException('Invalid Postman Collection JSON. Expected "info" and "item" array.');
    }

    const name = String(rawJson.info.name || 'Imported Collection').trim();
    const postmanId = rawJson.info._postman_id ? String(rawJson.info._postman_id) : null;
    const schemaUrl = rawJson.info.schema ? String(rawJson.info.schema) : null;
    const description = rawJson.info.description ? String(rawJson.info.description) : null;
    const endpoints: ParsedPostmanEndpoint[] = [];

    const walk = (items: any[], folderPath: string[]) => {
      for (const entry of items) {
        if (!entry || typeof entry !== 'object') continue;
        if (Array.isArray(entry.item)) {
          walk(entry.item, [...folderPath, String(entry.name || 'Folder')]);
          continue;
        }
        if (!entry.request) continue;

        const req = entry.request;
        const method = String(req.method || 'GET').toUpperCase();
        const urlObj = typeof req.url === 'string' ? { raw: req.url } : req.url || {};
        const rawUrl = redactText(String(urlObj.raw || ''));
        const pathParts = Array.isArray(urlObj.path) ? urlObj.path.filter(Boolean).join('/') : '';
        const path = pathParts ? `/${pathParts}` : rawUrl.replace(/^\{\{[^}]+\}\}/, '').split('?')[0];

        const headers = Array.isArray(req.header)
          ? req.header.map((h: any) => ({
              key: String(h.key || ''),
              value: SENSITIVE_KEYS.test(String(h.key || '')) ? '[REDACTED]' : String(h.value || ''),
            }))
          : [];

        const queryParams = Array.isArray(urlObj.query)
          ? urlObj.query.map((q: any) => ({
              key: String(q.key || ''),
              value:
                SENSITIVE_KEYS.test(String(q.key || '')) && !String(q.value || '').startsWith('{{')
                  ? '[REDACTED]'
                  : String(q.value || ''),
              disabled: Boolean(q.disabled),
            }))
          : [];

        let body: string | null = null;
        if (req.body) {
          if (req.body.mode === 'raw' && typeof req.body.raw === 'string') {
            body = req.body.raw;
          } else if (req.body.mode === 'urlencoded' || req.body.mode === 'formdata') {
            body = JSON.stringify(sanitizeJsonValue(req.body[req.body.mode] || []));
          }
        }

        const reqName = String(entry.name || path || 'Unnamed Request');
        endpoints.push({
          name: reqName,
          folder: folderPath.join(' / '),
          category: classifyEndpoint(reqName, path, rawUrl),
          method,
          rawUrl,
          path,
          headers,
          queryParams,
          body,
        });
      }
    };

    walk(rawJson.item, []);
    const rawSanitized = sanitizeJsonValue(rawJson);

    return { name, postmanId, schemaUrl, description, endpoints, rawSanitized };
  }

  list(salesforceOrgId?: string) {
    return this.prisma.postmanCollection.findMany({
      where: salesforceOrgId ? { salesforceOrgId } : {},
      include: {
        salesforceOrg: { select: { id: true, name: true, orgId: true, instanceUrl: true } },
        versions: {
          orderBy: { versionNumber: 'desc' },
          select: {
            id: true,
            versionNumber: true,
            fileName: true,
            endpointCount: true,
            endpoints: true,
            notes: true,
            createdAt: true,
          },
        },
      },
      orderBy: { updatedAt: 'desc' },
    });
  }

  async findOne(id: string) {
    const col = await this.prisma.postmanCollection.findUnique({
      where: { id },
      include: {
        salesforceOrg: { select: { id: true, name: true, orgId: true, instanceUrl: true } },
        versions: { orderBy: { versionNumber: 'desc' } },
      },
    });
    if (!col) throw new NotFoundException('Postman collection not found.');
    return col;
  }

  async importCollection(
    salesforceOrgId: string,
    file: { fieldname?: string; originalname: string; mimetype: string; buffer: Buffer; size?: number },
    notes: string | undefined,
    actorUserId: string,
    meta?: { ipAddress?: string; userAgent?: string },
  ) {
    if (!file) throw new BadRequestException('Postman collection JSON file is required.');
    const org = await this.prisma.salesforceOrg.findFirst({ where: { id: salesforceOrgId, deletedAt: null } });
    if (!org) throw new NotFoundException('Target Salesforce Sandbox org not found.');

    let rawJson: any;
    try {
      rawJson = JSON.parse(file.buffer.toString('utf8'));
    } catch {
      throw new BadRequestException('Uploaded file is not valid JSON.');
    }

    const parsed = this.parseCollectionJson(rawJson);

    const existing = await this.prisma.postmanCollection.findFirst({
      where: { salesforceOrgId, name: parsed.name },
      include: { versions: { orderBy: { versionNumber: 'desc' }, take: 1 } },
    });

    const collection = await this.prisma.$transaction(async (tx) => {
      const col =
        existing ||
        (await tx.postmanCollection.create({
          data: {
            salesforceOrgId,
            name: parsed.name,
            postmanId: parsed.postmanId,
            schemaUrl: parsed.schemaUrl,
            description: parsed.description,
            createdById: actorUserId,
          },
        }));

      const nextVersion = existing?.versions[0] ? existing.versions[0].versionNumber + 1 : 1;

      const ver = await tx.postmanCollectionVersion.create({
        data: {
          collectionId: col.id,
          versionNumber: nextVersion,
          fileName: file.originalname || 'collection.json',
          rawSanitized: parsed.rawSanitized as Prisma.InputJsonValue,
          endpoints: parsed.endpoints as unknown as Prisma.InputJsonValue,
          endpointCount: parsed.endpoints.length,
          uploadedById: actorUserId,
          notes: notes?.trim() || null,
        },
      });

      return tx.postmanCollection.update({
        where: { id: col.id },
        data: { activeVersionId: ver.id, postmanId: parsed.postmanId, schemaUrl: parsed.schemaUrl },
        include: {
          salesforceOrg: { select: { id: true, name: true, orgId: true } },
          versions: { orderBy: { versionNumber: 'desc' } },
        },
      });
    });

    await this.auditLogs.logAction({
      userId: actorUserId,
      action: 'POSTMAN_COLLECTION_IMPORTED',
      sandboxOrgId: salesforceOrgId,
      metadata: {
        collectionId: collection.id,
        name: collection.name,
        endpointCount: parsed.endpoints.length,
      },
      ...meta,
    });

    return collection;
  }

  async deleteCollection(id: string) {
    const existing = await this.prisma.postmanCollection.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Postman collection not found.');
    await this.prisma.postmanCollection.delete({ where: { id } });
    return { ok: true };
  }
}
