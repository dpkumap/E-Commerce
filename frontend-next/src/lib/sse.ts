import { ApiError, getApiBaseUrl } from './api';
import type {
  ChatDoneEvent,
  ChatHistoryTurn,
  ChatSourceSummary,
  ProductCategory,
} from './types';

export interface StreamChatCallbacks {
  onSources: (sources: ChatSourceSummary[]) => void;
  onDelta: (text: string) => void;
  onDone: (done: ChatDoneEvent) => void;
  onErrorEvent: (message: string) => void;
}

export interface StreamChatParams {
  message: string;
  history: ChatHistoryTurn[];
  category?: ProductCategory;
  maxPrice?: number;
  token?: string | null;
  signal: AbortSignal;
}

function parseFrame(rawFrame: string, callbacks: StreamChatCallbacks): void {
  const lines = rawFrame.split('\n');
  let eventName = 'message';
  const dataLines: string[] = [];

  for (const line of lines) {
    if (!line || line.startsWith(':')) {
      continue;
    }
    if (line.startsWith('event:')) {
      eventName = line.slice(6).trim();
    } else if (line.startsWith('data:')) {
      dataLines.push(line.slice(5).trimStart());
    }
  }

  if (dataLines.length === 0) {
    return;
  }

  const rawData = dataLines.join('\n');
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawData);
  } catch {
    return;
  }

  if (eventName === 'sources' && Array.isArray(parsed)) {
    callbacks.onSources(parsed as ChatSourceSummary[]);
  } else if (
    eventName === 'delta' &&
    typeof parsed === 'object' &&
    parsed !== null &&
    'text' in parsed &&
    typeof (parsed as { text: unknown }).text === 'string'
  ) {
    callbacks.onDelta((parsed as { text: string }).text);
  } else if (
    eventName === 'done' &&
    typeof parsed === 'object' &&
    parsed !== null
  ) {
    callbacks.onDone(parsed as ChatDoneEvent);
  } else if (
    eventName === 'error' &&
    typeof parsed === 'object' &&
    parsed !== null &&
    'message' in parsed &&
    typeof (parsed as { message: unknown }).message === 'string'
  ) {
    callbacks.onErrorEvent((parsed as { message: string }).message);
  }
}

export async function streamChat(
  params: StreamChatParams,
  callbacks: StreamChatCallbacks,
): Promise<void> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'text/event-stream',
  };
  if (params.token) {
    headers.Authorization = `Bearer ${params.token}`;
  }

  const body: Record<string, unknown> = {
    message: params.message,
  };
  if (params.history.length > 0) {
    body.history = params.history.slice(-6).map((turn) => ({
      role: turn.role,
      text: turn.text.slice(0, 1000),
    }));
  }
  if (params.category) {
    body.category = params.category;
  }
  if (params.maxPrice !== undefined && Number.isFinite(params.maxPrice)) {
    body.maxPrice = params.maxPrice;
  }

  const response = await fetch(`${getApiBaseUrl()}/api/chat/stream`, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
    signal: params.signal,
  });

  // Always check !res.ok BEFORE reading the SSE stream so 400/429/503 JSON errors surface cleanly.
  if (!response.ok) {
    const retryHeader = response.headers.get('Retry-After');
    const retryAfterSec = retryHeader ? Number(retryHeader) : undefined;
    let message = `Request failed (${response.status})`;
    try {
      const json = (await response.json()) as { message?: string | string[] };
      if (Array.isArray(json.message) && json.message.length > 0) {
        message = json.message.join('. ');
      } else if (typeof json.message === 'string' && json.message.trim()) {
        message = json.message;
      }
    } catch {
      // Non-JSON error body.
    }
    throw new ApiError(
      message,
      response.status,
      Number.isFinite(retryAfterSec) ? retryAfterSec : undefined,
    );
  }

  if (!response.body) {
    throw new Error('Streaming response body is unavailable in this browser.');
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder('utf-8');
  let buffer = '';

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) {
        break;
      }

      // Normalize \r\n -> \n and buffer across partial TCP chunk boundaries.
      buffer += decoder.decode(value, { stream: true }).replace(/\r\n/g, '\n');

      let boundary = buffer.indexOf('\n\n');
      while (boundary !== -1) {
        const rawFrame = buffer.slice(0, boundary);
        buffer = buffer.slice(boundary + 2);
        if (rawFrame.trim()) {
          parseFrame(rawFrame, callbacks);
        }
        boundary = buffer.indexOf('\n\n');
      }
    }

    // Flush any remaining decoder bytes and trailing frame on EOF.
    buffer += decoder.decode().replace(/\r\n/g, '\n');
    if (buffer.trim()) {
      parseFrame(buffer, callbacks);
    }
  } finally {
    reader.releaseLock();
  }
}
