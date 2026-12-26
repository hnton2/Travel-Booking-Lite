import { Ajv } from 'ajv';
import addFormatsModule from 'ajv-formats';

// ajv-formats is CommonJS: its default export sits one level deeper in ESM.
const addFormats = addFormatsModule as unknown as typeof addFormatsModule.default;

interface OpenApi {
  paths: Record<string, Record<string, { responses: Record<string, { description?: string; content?: Record<string, { schema: object }> }> }>>;
  components: { schemas: Record<string, { additionalProperties?: boolean }> };
}

/** The API's own OpenAPI document, used to check what the API really sends. */
export class Contract {
  private readonly ajv = new Ajv({ strict: false, allErrors: true });

  private constructor(readonly document: OpenApi) {
    addFormats(this.ajv);
    // OpenAPI allows extra fields. Here one means either a leak (such as
    // idempotency_key) or a DTO that somebody forgot to update.
    for (const schema of Object.values(document.components.schemas)) {
      schema.additionalProperties = false;
    }
    this.ajv.addSchema(document, 'openapi');
  }

  static async load(url: string): Promise<Contract> {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`GET ${url}: HTTP ${response.status}`);
    return new Contract((await response.json()) as OpenApi);
  }

  /** What the contract promises: "GET /path 200", or "GET /path 404 ERROR_CODE". */
  documented(): string[] {
    return Object.entries(this.document.paths).flatMap(([path, operations]) =>
      Object.entries(operations).flatMap(([method, { responses }]) =>
        Object.entries(responses).flatMap(([status, { description }]) => {
          const reply = `${method.toUpperCase()} ${path} ${status}`;
          if (Number(status) < 400) return [reply];
          const codes = (description ?? '').split(',').map((code) => code.trim());
          if (!codes.every((code) => /^[A-Z_]+$/.test(code))) {
            throw new Error(`${reply}: describe it as a list of error codes, not "${description}"`);
          }
          return codes.map((code) => `${reply} ${code}`);
        }),
      ),
    );
  }

  /** Checks a reply and returns which documented item it is. */
  assertMatches(method: string, path: string, status: number, body: unknown): string {
    const where = `${method.toUpperCase()} ${path} -> ${status}`;
    const response = this.document.paths[path]?.[method]?.responses[status];
    if (!response) {
      throw new Error(`${where} is not in the OpenAPI contract. Body: ${JSON.stringify(body)}`);
    }
    if (!response.content?.['application/json']) throw new Error(`${where} documents no JSON body`);

    const pointer = ['paths', path, method, 'responses', String(status), 'content', 'application/json', 'schema']
      .map((part) => encodeURIComponent(part.replaceAll('~', '~0').replaceAll('/', '~1')))
      .join('/');
    const validate = this.ajv.getSchema(`openapi#/${pointer}`);
    if (!validate) throw new Error(`${where}: schema not found`);
    if (!validate(body)) {
      throw new Error(`${where} breaks the contract: ${this.ajv.errorsText(validate.errors)}\n${JSON.stringify(body, null, 2)}`);
    }
    const code = status < 400 ? '' : ` ${(body as { code: string }).code}`;
    const item = `${method.toUpperCase()} ${path} ${status}${code}`;
    if (!this.documented().includes(item)) throw new Error(`"${item}" is not in the OpenAPI contract`);
    return item;
  }
}
