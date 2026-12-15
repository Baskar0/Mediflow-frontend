import { apiRequest, downloadBlob } from "./client";

export function getInvoices({ patientId, search } = {}) {
  const params = new URLSearchParams();
  if (patientId) {
    params.set("patientId", String(patientId));
  }
  if (search && String(search).trim()) {
    params.set("search", String(search).trim());
  }
  const query = params.toString();
  return apiRequest(query ? `/api/invoices?${query}` : "/api/invoices");
}

export function getInvoiceById(invoiceId) {
  return apiRequest(`/api/invoices/${invoiceId}`);
}

export function getInvoicePayments(invoiceId) {
  return apiRequest(`/api/invoices/${invoiceId}/payments`);
}

export function createInvoice(payload) {
  return apiRequest("/api/invoices", {
    method: "POST",
    body: payload,
  });
}

export function recordPayment(invoiceId, payload) {
  return apiRequest(`/api/invoices/${invoiceId}/payments`, {
    method: "POST",
    body: payload,
  });
}

export function downloadReceiptPdf(paymentId) {
  return downloadBlob(`/api/payments/${paymentId}/receipt`);
}
