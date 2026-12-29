import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Logger,
  Post,
  Res,
  UseGuards,
} from '@nestjs/common';
import { Response } from 'express';
import {
  MATCHED_IDS_HEADER_MAX_CHARS,
  parseMatchedIdsHeader,
} from './chat-prompt';
import { ChatService, ChatSourceSummary } from './chat.service';
import { ChatStreamDto } from './dto/chat-stream.dto';
import { ChatRateLimitGuard } from './guards/chat-rate-limit.guard';

@Controller('chat')
export class ChatController {
  private readonly logger = new Logger(ChatController.name);

  constructor(private readonly chatService: ChatService) {}

  @Post('stream')
  @HttpCode(HttpStatus.OK)
  @UseGuards(ChatRateLimitGuard)
  async stream(
    @Body() dto: ChatStreamDto,
    @Res() res: Response,
  ): Promise<void> {
    // Run config check, cache lookup, and $vectorSearch BEFORE opening SSE headers
    // so validation/503/429 errors return clean JSON via HttpExceptionFilter.
    const prepared = await this.chatService.prepareTurn(dto);

    const abortController = new AbortController();
    let clientDisconnected = false;

    const onClose = () => {
      if (!res.writableEnded) {
        clientDisconnected = true;
        abortController.abort();
      }
    };

    res.on('close', onClose);

    // Use setHeader + flushHeaders (not writeHead) to preserve CORS headers.
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders();

    const writeEvent = (event: string, data: unknown): boolean => {
      if (res.writableEnded || res.destroyed || clientDisconnected) {
        return false;
      }
      res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
      return true;
    };

    try {
      if (prepared.cached) {
        writeEvent('sources', prepared.cached.sources);
        writeEvent('delta', { text: prepared.cached.reply });
        writeEvent('done', {
          cached: true,
          model: prepared.cached.model,
          productCount: prepared.cached.sources.length,
        });
        return;
      }

      const sourcesById = new Map<number, ChatSourceSummary>(
        prepared.sources.map((s) => [s.id, s]),
      );
      const allowedIds = new Set<number>(sourcesById.keys());

      const stream = await this.chatService.generateStream(
        dto,
        prepared.retrievedProducts,
        abortController.signal,
      );

      let headerResolved = false;
      let headerBuffer = '';
      let stripLeadingNewlines = false;
      let matchedSources: ChatSourceSummary[] = [];
      let fullReply = '';

      const emitReplyText = (text: string) => {
        if (!text) {
          return;
        }
        let cleaned = text;
        if (stripLeadingNewlines) {
          cleaned = cleaned.replace(/^\r?\n+/, '');
          if (!cleaned) {
            return;
          }
          stripLeadingNewlines = false;
        }
        fullReply += cleaned;
        writeEvent('delta', { text: cleaned });
      };

      const resolveWithoutHeader = (reason: string, bufferedText: string) => {
        this.logger.warn(
          `MATCHED_IDS header fallback (${reason}); emitting sources: []`,
        );
        headerResolved = true;
        matchedSources = [];
        writeEvent('sources', matchedSources);
        emitReplyText(bufferedText);
      };

      for await (const chunk of stream) {
        if (clientDisconnected || res.writableEnded || res.destroyed) {
          break;
        }
        const text = chunk.text;
        if (!text) {
          continue;
        }

        if (headerResolved) {
          emitReplyText(text);
          continue;
        }

        headerBuffer += text;
        const newlineIndex = headerBuffer.indexOf('\n');

        if (newlineIndex !== -1) {
          const headerLine = headerBuffer.slice(0, newlineIndex);
          const remainder = headerBuffer.slice(newlineIndex + 1);
          const parsed = parseMatchedIdsHeader(headerLine, allowedIds);

          if (!parsed.valid) {
            resolveWithoutHeader('malformed header line', headerBuffer);
            continue;
          }

          headerResolved = true;
          matchedSources = parsed.matchedIds
            .map((id) => sourcesById.get(id))
            .filter((s): s is ChatSourceSummary => s !== undefined);

          writeEvent('sources', matchedSources);
          stripLeadingNewlines = true;
          emitReplyText(remainder);
          continue;
        }

        if (headerBuffer.length > MATCHED_IDS_HEADER_MAX_CHARS) {
          resolveWithoutHeader('exceeded buffer cap without newline', headerBuffer);
        }
      }

      if (!clientDisconnected && !res.writableEnded && !res.destroyed) {
        if (!headerResolved) {
          resolveWithoutHeader('stream ended without newline', headerBuffer);
        }

        if (prepared.cacheKey && fullReply.trim().length > 0) {
          await this.chatService.saveToCache(prepared.cacheKey, {
            sources: matchedSources,
            reply: fullReply,
            model: prepared.model,
          });
        }

        writeEvent('done', {
          cached: false,
          model: prepared.model,
          productCount: matchedSources.length,
        });
      }
    } catch (error) {
      if (clientDisconnected || abortController.signal.aborted) {
        this.logger.debug('Chat stream aborted due to client disconnect');
        return;
      }

      const detail = error instanceof Error ? error.message : 'Unknown error';
      this.logger.error(`Chat stream error (model=${prepared.model}): ${detail}`);
      writeEvent('error', {
        message: 'Failed to generate assistant response. Please try again.',
      });
    } finally {
      res.off('close', onClose);
      if (!res.writableEnded && !res.destroyed) {
        res.end();
      }
    }
  }
}
