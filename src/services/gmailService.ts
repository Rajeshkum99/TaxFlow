import { GmailMessage, GmailSendPayload } from '../types';
import { getAccessToken } from './googleAuth';

const GMAIL_API_BASE = 'https://gmail.googleapis.com/gmail/v1/users/me';

// Base64 URL safe encoder
function base64UrlEncode(str: string): string {
  return btoa(unescape(encodeURIComponent(str)))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

// Decode base64url
function base64UrlDecode(str: string): string {
  let base64 = str.replace(/-/g, '+').replace(/_/g, '/');
  while (base64.length % 4) {
    base64 += '=';
  }
  try {
    return decodeURIComponent(escape(atob(base64)));
  } catch (e) {
    try {
      return atob(base64);
    } catch {
      return str;
    }
  }
}

// Extract body from Gmail message payload parts
function extractBodyFromPayload(payload: any): { html?: string; text?: string } {
  let html = '';
  let text = '';

  if (!payload) return { html, text };

  if (payload.body && payload.body.data) {
    const decoded = base64UrlDecode(payload.body.data);
    if (payload.mimeType === 'text/html') {
      html = decoded;
    } else {
      text = decoded;
    }
  }

  if (payload.parts && Array.isArray(payload.parts)) {
    for (const part of payload.parts) {
      if (part.mimeType === 'text/plain' && part.body && part.body.data) {
        text = base64UrlDecode(part.body.data);
      } else if (part.mimeType === 'text/html' && part.body && part.body.data) {
        html = base64UrlDecode(part.body.data);
      } else if (part.parts) {
        const nested = extractBodyFromPayload(part);
        if (nested.html) html = nested.html;
        if (nested.text) text = nested.text;
      }
    }
  }

  return { html, text };
}

// Categorize email subject/body into accounting/tax category
function categorizeEmail(subject: string = '', snippet: string = '', from: string = ''): GmailMessage['category'] {
  const combined = `${subject} ${snippet} ${from}`.toLowerCase();
  if (combined.includes('gst') || combined.includes('gstr') || combined.includes('eway') || combined.includes('e-invoice')) {
    return 'gst';
  }
  if (combined.includes('tds') || combined.includes('26q') || combined.includes('24q') || combined.includes('form 16') || combined.includes('challan 281')) {
    return 'tds';
  }
  if (combined.includes('salary') || combined.includes('payslip') || combined.includes('epf') || combined.includes('esic') || combined.includes('payroll')) {
    return 'payroll';
  }
  if (combined.includes('itr') || combined.includes('income tax') || combined.includes('assessment') || combined.includes('115bac') || combined.includes('advance tax')) {
    return 'incometax';
  }
  if (combined.includes('invoice') || combined.includes('bill') || combined.includes('receipt') || combined.includes('po#') || combined.includes('payment')) {
    return 'invoice';
  }
  if (combined.includes('notice') || combined.includes('demand') || combined.includes('scrutiny') || combined.includes('summons') || combined.includes('gazette')) {
    return 'notice';
  }
  return 'general';
}

export const gmailService = {
  // Fetch messages list
  async listMessages(query: string = '', maxResults = 30): Promise<GmailMessage[]> {
    const token = await getAccessToken();
    if (!token) {
      throw new Error('Google authentication token not available. Please sign in.');
    }

    const params = new URLSearchParams();
    params.set('maxResults', String(maxResults));
    if (query.trim()) {
      params.set('q', query.trim());
    }

    const response = await fetch(`${GMAIL_API_BASE}/messages?${params.toString()}`, {
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json'
      }
    });

    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      throw new Error(err.error?.message || `Failed to fetch messages: ${response.statusText}`);
    }

    const data = await response.json();
    const messageHeaders: { id: string; threadId: string }[] = data.messages || [];

    // Fetch individual message details in parallel batches (up to 15)
    const detailedMessages: GmailMessage[] = await Promise.all(
      messageHeaders.slice(0, 15).map(async (m) => {
        try {
          return await this.getMessage(m.id);
        } catch {
          return {
            id: m.id,
            threadId: m.threadId,
            snippet: 'Message could not be fully loaded',
            internalDate: Date.now().toString(),
            labelIds: ['INBOX'],
            subject: 'Email Message'
          };
        }
      })
    );

    return detailedMessages;
  },

  // Get specific message detail
  async getMessage(id: string): Promise<GmailMessage> {
    const token = await getAccessToken();
    if (!token) {
      throw new Error('Google authentication token not available.');
    }

    const response = await fetch(`${GMAIL_API_BASE}/messages/${id}?format=full`, {
      headers: {
        Authorization: `Bearer ${token}`
      }
    });

    if (!response.ok) {
      throw new Error(`Failed to fetch message ${id}`);
    }

    const msg = await response.json();
    const headers: { name: string; value: string }[] = msg.payload?.headers || [];
    
    const subject = headers.find(h => h.name.toLowerCase() === 'subject')?.value || '(No Subject)';
    const from = headers.find(h => h.name.toLowerCase() === 'from')?.value || '';
    const to = headers.find(h => h.name.toLowerCase() === 'to')?.value || '';
    const date = headers.find(h => h.name.toLowerCase() === 'date')?.value || '';

    const { html, text } = extractBodyFromPayload(msg.payload);
    const category = categorizeEmail(subject, msg.snippet, from);

    return {
      id: msg.id,
      threadId: msg.threadId,
      snippet: msg.snippet || '',
      historyId: msg.historyId,
      internalDate: msg.internalDate || Date.now().toString(),
      labelIds: msg.labelIds || [],
      subject,
      from,
      to,
      date,
      bodyHtml: html || undefined,
      bodyText: text || msg.snippet,
      hasAttachments: Boolean(msg.payload?.parts?.some((p: any) => p.filename && p.filename.length > 0)),
      category
    };
  },

  // Send an Email via Gmail API
  async sendMessage(payload: GmailSendPayload): Promise<{ id: string; threadId: string }> {
    const token = await getAccessToken();
    if (!token) {
      throw new Error('Google authentication token not available. Please sign in.');
    }

    // Build standard RFC 2822 raw email string
    const emailLines = [
      `To: ${payload.to}`,
      payload.cc ? `Cc: ${payload.cc}` : '',
      payload.bcc ? `Bcc: ${payload.bcc}` : '',
      `Subject: =?utf-8?B?${btoa(unescape(encodeURIComponent(payload.subject)))}?=`,
      'MIME-Version: 1.0',
      payload.isHtml ? 'Content-Type: text/html; charset=UTF-8' : 'Content-Type: text/plain; charset=UTF-8',
      'Content-Transfer-Encoding: 7bit',
      '',
      payload.body
    ].filter(Boolean).join('\r\n');

    const encodedRaw = base64UrlEncode(emailLines);

    const response = await fetch(`${GMAIL_API_BASE}/messages/send`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ raw: encodedRaw })
    });

    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      throw new Error(err.error?.message || `Failed to send email: ${response.statusText}`);
    }

    return await response.json();
  },

  // Create Draft
  async createDraft(payload: GmailSendPayload): Promise<{ id: string }> {
    const token = await getAccessToken();
    if (!token) {
      throw new Error('Google authentication token not available.');
    }

    const emailLines = [
      `To: ${payload.to}`,
      `Subject: =?utf-8?B?${btoa(unescape(encodeURIComponent(payload.subject)))}?=`,
      'MIME-Version: 1.0',
      payload.isHtml ? 'Content-Type: text/html; charset=UTF-8' : 'Content-Type: text/plain; charset=UTF-8',
      '',
      payload.body
    ].join('\r\n');

    const encodedRaw = base64UrlEncode(emailLines);

    const response = await fetch(`${GMAIL_API_BASE}/drafts`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        message: {
          raw: encodedRaw
        }
      })
    });

    if (!response.ok) {
      throw new Error(`Failed to save draft`);
    }

    return await response.json();
  },

  // Trash message
  async trashMessage(id: string): Promise<void> {
    const token = await getAccessToken();
    if (!token) {
      throw new Error('Google authentication token not available.');
    }

    const response = await fetch(`${GMAIL_API_BASE}/messages/${id}/trash`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`
      }
    });

    if (!response.ok) {
      throw new Error(`Failed to move message ${id} to trash`);
    }
  }
};
