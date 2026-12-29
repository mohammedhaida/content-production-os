import { randomBytes } from "node:crypto";
import { FIELDS } from "../contract";
import type { Secrets } from "../integrations";
import { safeRequest } from "../safe-fetch";

async function call<T>(s: Secrets["documenso"], method: string, path: string, body?: { type: string; data: Buffer | string }): Promise<T> {
  const r = await safeRequest(`${s.url.replace(/\/$/, "")}/api/v2${path}`, {
    method, body: body?.data, headers: { Authorization: s.apiKey, ...(body ? { "Content-Type": body.type, "Content-Length": String(Buffer.byteLength(body.data)) } : {}) },
  });
  if (r.status >= 300) throw new Error(`Documenso ${path}: ${r.status} ${r.text.slice(0, 300)}`);
  return JSON.parse(r.text);
}

export const testDocumenso = (s: Secrets["documenso"]) => call(s, "GET", "/envelope?perPage=1");

export async function createEnvelope(s: Secrets["documenso"], d: { title: string; externalId: string; pdf: Buffer; page: number; email: string; name: string; back: string }) {
  const payload = JSON.stringify({
    type: "DOCUMENT", title: d.title, externalId: d.externalId,
    recipients: [{ email: d.email, name: d.name, role: "SIGNER",
      fields: Object.entries(FIELDS).map(([type, pos]) => ({ identifier: 0, type, page: d.page, ...pos })) }],
    // we ask for the signature ourselves, with a link that shows when it is opened. Documenso only sends the signed copy
    meta: { redirectUrl: d.back, distributionMethod: "EMAIL", emailSettings: { recipientSigningRequest: false, recipientRemoved: false, recipientSigned: false, documentPending: false, documentDeleted: false, documentCompleted: true, ownerDocumentCompleted: true } },
  });
  const b = `----contentos${randomBytes(12).toString("hex")}`;
  const data = Buffer.concat([
    Buffer.from(`--${b}\r\nContent-Disposition: form-data; name="payload"\r\n\r\n${payload}\r\n--${b}\r\nContent-Disposition: form-data; name="files"; filename="contract.pdf"\r\nContent-Type: application/pdf\r\n\r\n`),
    d.pdf, Buffer.from(`\r\n--${b}--\r\n`)]);
  return (await call<{ id: string }>(s, "POST", "/envelope/create", { type: `multipart/form-data; boundary=${b}`, data })).id;
}

export const getEnvelope = (s: Secrets["documenso"], id: string) =>
  call<{ status: string; externalId: string | null }>(s, "GET", `/envelope/${encodeURIComponent(id)}`);

export async function distribute(s: Secrets["documenso"], envelopeId: string) {
  const r = await call<{ recipients: { signingUrl: string }[] }>(s, "POST", "/envelope/distribute",
    { type: "application/json", data: JSON.stringify({ envelopeId }) });
  return r.recipients[0]?.signingUrl ?? null;
}

/** The finished PDF, with the signature on it. */
export async function signedPdf(s: Secrets["documenso"], envelopeId: string) {
  const { envelopeItems: [item] } = await call<{ envelopeItems: { id: string }[] }>(s, "GET", `/envelope/${encodeURIComponent(envelopeId)}`);
  if (!item) return null;
  const r = await safeRequest(`${s.url.replace(/\/$/, "")}/api/v2/envelope/item/${encodeURIComponent(item.id)}/download?version=signed`, { headers: { Authorization: s.apiKey }, max: 20_000_000 });
  return r.status === 200 && r.data.subarray(0, 4).toString() === "%PDF" ? r.data : null;
}
