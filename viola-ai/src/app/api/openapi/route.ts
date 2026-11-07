import { NextResponse } from 'next/server';

export function GET() {
  return NextResponse.json({
    openapi: '3.1.0',
    info: { title: 'Viola AI API', version: 'v1' },
    servers: [{ url: 'https://ai.violakrd.com' }],
    components: { securitySchemes: { bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'viola API key' } } },
    security: [{ bearerAuth: [] }],
    paths: {
      '/api/v1/conversations': { get: { summary: 'List own conversations', responses: { '200': { description: 'Conversation list' } } }, post: { summary: 'Create own conversation', responses: { '201': { description: 'Conversation' } } } },
      '/api/v1/conversations/{id}': { get: { summary: 'Read own conversation', parameters: [{ name: 'id', in: 'path', required: true }], responses: { '200': { description: 'Conversation and messages' } } } },
      '/api/v1/conversations/{id}/messages': { post: { summary: 'Stream a chat message over SSE', parameters: [{ name: 'id', in: 'path', required: true }], responses: { '200': { description: 'SSE stream' } } } },
      '/api/v1/memory': { get: { summary: 'List or read own Markdown memory', responses: { '200': { description: 'Memory document(s)' } } }, post: { summary: 'Write own Markdown memory', responses: { '200': { description: 'Versioned document' } } }, delete: { summary: 'Delete own Markdown memory', responses: { '200': { description: 'Deleted' } } } },
    },
  });
}
