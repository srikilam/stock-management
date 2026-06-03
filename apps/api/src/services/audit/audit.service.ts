type AuditAction = 'CREATE' | 'UPDATE' | 'CANCEL';
type AuditEntityType = 'LOAD_STOCK' | 'SALES_ENTRY';

type AuditActor = {
  id?: number;
  username?: string;
  email?: string;
  app_role?: string | null;
} | null;

type TransactionDocument = {
  id?: number;
  documentId?: string;
  document_no?: string;
  load_date?: string;
  sales_date?: string;
  status?: string;
  van?: {
    id?: number;
    documentId?: string;
    code?: string;
    plate_no?: string;
  } | null;
  employee?: {
    id?: number;
    documentId?: string;
    code?: string;
    name?: string;
  } | null;
  items?: Array<Record<string, unknown>>;
};

type AuditSnapshot = {
  document_no?: string;
  date?: string;
  status?: string;
  van?: {
    code?: string;
    plate_no?: string;
  } | null;
  employee?: {
    code?: string;
    name?: string;
  } | null;
  item_count: number;
  items: Array<Record<string, unknown>>;
};

type RecordAuditInput = {
  action: AuditAction;
  entityType: AuditEntityType;
  beforeDocument?: TransactionDocument | null;
  afterDocument?: TransactionDocument | null;
  actor?: AuditActor;
};

function buildSnapshot(document?: TransactionDocument | null): AuditSnapshot | null {
  if (!document) {
    return null;
  }

  return {
    document_no: document.document_no,
    date: document.load_date ?? document.sales_date,
    status: document.status,
    van: document.van
      ? {
          code: document.van.code,
          plate_no: document.van.plate_no,
        }
      : null,
    employee: document.employee
      ? {
          code: document.employee.code,
          name: document.employee.name,
        }
      : null,
    item_count: Array.isArray(document.items) ? document.items.length : 0,
    items: Array.isArray(document.items) ? document.items : [],
  };
}

async function resolveActor(strapi: any, actor: AuditActor) {
  if (!actor?.id) {
    return {
      actor: null,
      actor_name: 'system',
      actor_email: null,
      actor_role: null,
    };
  }

  const user = await strapi.query('plugin::users-permissions.user').findOne({
    where: { id: actor.id },
  });

  return {
    actor: user?.id ?? actor.id,
    actor_name: user?.username ?? actor.username ?? 'system',
    actor_email: user?.email ?? actor.email ?? null,
    actor_role: user?.app_role ?? actor.app_role ?? null,
  };
}

export const createAuditService = (strapi: any) => {
  return {
    async recordTransaction(input: RecordAuditInput) {
      const afterSnapshot = buildSnapshot(input.afterDocument);
      const beforeSnapshot = buildSnapshot(input.beforeDocument);

      if (!afterSnapshot && !beforeSnapshot) {
        return null;
      }

      const actor = await resolveActor(strapi, input.actor ?? null);
      const document = input.afterDocument ?? input.beforeDocument;

      if (!document?.documentId || !document.document_no) {
        return null;
      }

      return strapi.documents('api::audit-log.audit-log' as any).create({
        data: {
          action: input.action,
          entity_type: input.entityType,
          entity_document_id: document.documentId,
          document_no: document.document_no,
          before_snapshot: beforeSnapshot,
          after_snapshot: afterSnapshot,
          ...actor,
        } as any,
      });
    },
  };
};
